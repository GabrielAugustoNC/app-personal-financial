// ============================================================
// utils/pdfInvoiceParser.ts — importação de faturas de cartão em PDF.
//
// Extrai o texto do PDF no navegador (pdfjs-dist) e reconhece os
// layouts dos emissores suportados: Nubank, Mercado Pago e Bradesco.
// Cada transação encontrada é convertida em um CardDetailItem
// (name, amount, category), o mesmo formato aceito pela importação
// de CSV — o backend recebe exatamente o mesmo payload.
// ============================================================

export type InvoiceIssuer = 'nubank' | 'mercado-pago' | 'bradesco';

export interface ParsedInvoiceItem {
  name    : string;   // "dd/mm Descrição do estabelecimento"
  amount  : number;   // valor positivo da compra
  category: string;   // categoria inferida por palavra-chave
}

export interface ParsedInvoice {
  issuer        : InvoiceIssuer;
  issuerLabel   : string;
  invoiceTotal  : number | null;    // total declarado no PDF, quando encontrado
  items         : ParsedInvoiceItem[];
  skippedRefunds: number;          // estornos/linhas negativas ignoradas
  warnings      : string[];        // divergências detectadas na extração
}

// ---------- Extração de texto do PDF ----------

// Worker do pdf.js criado a partir de um Blob URL. O arquivo .mjs servido
// pelo backend pode chegar com MIME errado (ou como worker clássico) e
// quebrar a inicialização — o Blob elimina essa dependência de rede.
let workerBlobUrl: string | null = null;
let pdfWorkerPort: Worker | null = null;

async function setupPdfWorker(pdfjs: typeof import('pdfjs-dist')): Promise<void> {
  if (pdfWorkerPort) return;

  const workerSource = (await import('pdfjs-dist/build/pdf.worker.min.mjs?raw')).default;
  if (!workerBlobUrl) {
    workerBlobUrl = URL.createObjectURL(
      new Blob([workerSource], { type: 'text/javascript' })
    );
  }

  // workerSrc cobre o fallback "fake worker" do pdf.js (import da própria URL,
  // que funciona para Blob) e workerPort fixa um worker de módulo dedicado.
  pdfjs.GlobalWorkerOptions.workerSrc = workerBlobUrl;
  try {
    pdfWorkerPort = new Worker(workerBlobUrl, { type: 'module' });
    pdfjs.GlobalWorkerOptions.workerPort = pdfWorkerPort;
  } catch {
    // Sem suporte a Worker (contextos restritos): pdf.js roda na thread
    // principal usando o workerSrc acima.
  }
}

/**
 * Lê o arquivo e devolve as linhas de texto de todas as páginas.
 * Usa import dinâmico para não pesar o bundle inicial (mesmo padrão do reportGenerator).
 */
async function extractPdfLines(file: File): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist');
  await setupPdfWorker(pdfjs);

  const buffer = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;

  const lines: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    let current = '';
    for (const raw of content.items as Array<{ str: string; hasEOL?: boolean }>) {
      current += raw.str;
      if (raw.hasEOL) {
        lines.push(current.trim().replace(/\u2212/g, '-'));
        current = '';
      }
    }
    if (current.trim()) lines.push(current.trim().replace(/\u2212/g, '-'));
  }
  return lines;
}

// ---------- Utilidades ----------

// Converte "1.234,56" em 1234.56 (formato monetário brasileiro).
function parseMoney(token: string): number {
  const normalized = token.replace(/\./g, '').replace(',', '.');
  const value = parseFloat(normalized);
  return isNaN(value) ? 0 : value;
}

// Token monetário no final da linha: "R$ 71,83" ou "71,83" (Bradesco).
const MONEY_AT_END = /(?:R\$\s*)?((?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})\s*$/;

function extractAmountAtEnd(line: string): number | null {
  const match = MONEY_AT_END.exec(line);
  if (!match) return null;
  const value = parseMoney(match[1]);
  return value > 0 ? value : null;
}

// Detecta sinal negativo (pdf.js traz o "−" como U+2212 em faturas Nubank).
function isNegativeLine(line: string): boolean {
  return /[−-]\s*R\$\s*[\d.,]+/.test(line) || /Estorno/i.test(line);
}

const MONTHS_PT: Record<string, number> = {
  JAN: 1, FEV: 2, MAR: 3, ABR: 4, MAI: 5, JUN: 6,
  JUL: 7, AGO: 8, SET: 9, OUT: 10, NOV: 11, DEZ: 12,
};

/**
 * Resolve o ano de uma compra sem ano explícito na linha.
 * A fatura referencia transações de até ~2 meses antes da data da
 * transação (a fatura em si) registrada no Vaulto.
 */
function resolveYear(month: number, referenceDate: Date): number {
  let year = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1;
  // Se o mês da compra "passou" do mês de referência, ele pertence ao ano anterior.
  if (month > refMonth + 1) year -= 1;
  return year;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

// ---------- Categorização por palavra-chave ----------

// Normaliza para comparação: maiúsculas e sem acentos.
function normalize(text: string): string {
  return text
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

// Regras avaliadas em ordem — a primeira que casa define a categoria.
const CATEGORY_RULES: Array<{ pattern: RegExp; category: string }> = [
  // Assinaturas e serviços recorrentes
  { pattern: /NETFLIX|SPOTIFY|DISNEY|HBO|AMAZON\s?PRIME|PRIME VIDEO|GOOGLE\*?ONE|YOUTUBE|APPLE\.?COM|DEEZER|ULTRAVIOLETA/, category: 'Assinaturas' },
  // Transporte e combustível
  { pattern: /UBER|CABIFY|99POP|UNIDAS|LOCALIZA|MOVIDA|POSTO|SHELL|IPIRANGA|PETROBRAS|COMBUSTIV/, category: 'Transporte' },
  // Saúde e farmácias
  { pattern: /RAIA|DROGASIL|DROGARIA|DROGARI|FARMACIA|FARMA\b|PANVEL|PRECO POPULAR|SAO JOAO FARM|DROGA/, category: 'Saúde' },
  // Alimentação: delivery, restaurantes e supermercados
  { pattern: /IFOOD|IFD\*I?FOOD|RESTAURANTE|PIZZA|FAZPIZZA|DOGZILLA|HABIBS|MCDONALD|BURGER|BOBS|SUBWAY|CONDOR|MUFFATO|ANGELONI|CARREFOUR|SUPER\s?MERCADO|PANIFICADORA|CONFEIT|HORTIFRUTI|PADARIA|EMPORIO|FEIRA/, category: 'Alimentação' },
  // Vestuário
  { pattern: /RENNER|RIACHUELO|C&A\b|SHEIN|ZARA|NETSHOES|CASTRUCCI|LOJA DO\s?CRIANCA/, category: 'Vestuário' },
  // Educação
  { pattern: /ESCOLA|FACULDADE|CURSO\b|UDEMY|ALURA|DUOLINGO|UNIVERSIDADE|COLEGIO/, category: 'Educação' },
  // Moradia e contas domésticas
  { pattern: /ENERGIA|COPEL|SANEPAR|COPASA|SABESP|GAS NATURAL|ALUGUEL|CONDOMINIO|IPTU|MADEIRAMADEI|CASAS? DO\s?FUTURO|ETNA/, category: 'Moradia' },
  // Lazer
  { pattern: /CINEMA|KINOPOLIS|PLAYCENTER|BOWLING|TEATRO|SHOW\b|PARQUE/, category: 'Lazer' },
];

function inferCategory(description: string): string {
  const normalized = normalize(description);
  for (const rule of CATEGORY_RULES) {
    if (rule.pattern.test(normalized)) return rule.category;
  }
  return 'Outros';
}

// ---------- Detecção do emissor ----------

const ISSUER_MARKERS: Array<{ issuer: InvoiceIssuer; label: string; pattern: RegExp }> = [
  { issuer: 'nubank',      label: 'Nubank',      pattern: /Nu Pagamentos|Nubank/i },
  { issuer: 'mercado-pago', label: 'Mercado Pago', pattern: /Mercado Pago/i },
  { issuer: 'bradesco',    label: 'Bradesco',    pattern: /Bradesco/i },
];

function detectIssuer(allText: string): { issuer: InvoiceIssuer; label: string } {
  const found = ISSUER_MARKERS.find(m => m.pattern.test(allText));
  if (!found) {
    throw new Error('Fatura não reconhecida. Layouts suportados: Nubank, Mercado Pago e Bradesco.');
  }
  return { issuer: found.issuer, label: found.label };
}

// ---------- Parsers por emissor ----------

interface RawEntry {
  day      : number;
  month    : number;
  year     : number;
  description: string;
  amount   : number;
}

// Nubank: "01 NOV •••• 1398 Shopee*Class Room Polt - Parcela 3/10 R$ 71,83"
// Estornos entram como lançamentos negativos ("Estorno de ..." com "−R$")
// e depois são aplicados como crédito sobre a compra correspondente.
function parseNubank(lines: string[], referenceDate: Date): RawEntry[] {
  const entries: RawEntry[] = [];

  const lineRe = /^(\d{2}) ([A-ZÇ]{3})\b(.*)$/;
  for (const line of lines) {
    const match = lineRe.exec(line);
    if (!match) continue;

    const description = match[3]
      .replace(/(?:[−-]\s*)?R\$\s*[\d.,]+\s*$/, '') // remove valor no fim
      .replace(/^[-–]\s*/, '')
      .trim();

    if (/^Pagamento em |^Saldo restante|^Pagamento recebido/.test(description)) continue;

    const negative = isNegativeLine(line);
    const amount = extractAmountAtEnd(line);
    const month = MONTHS_PT[match[2].slice(0, 3)] ?? referenceDate.getMonth() + 1;
    if (!amount || !description) continue;

    entries.push({
      day: parseInt(match[1], 10),
      month,
      year: resolveYear(month, referenceDate),
      description,
      amount: negative ? -amount : amount,
    });
  }
  return entries;
}

// Mercado Pago: "18/11 EBN*SPOTIFY R$ 31,90"
// Ignora "10/11 Pagamento da fatura..." e "08/08 PAGAMENTO Parcela 4 de 6".
function parseMercadoPago(lines: string[], referenceDate: Date): RawEntry[] {
  const entries: RawEntry[] = [];

  const lineRe = /^(\d{2})\/(\d{2})\s+(.*)$/;
  for (const line of lines) {
    const match = lineRe.exec(line);
    if (!match) continue;

    const description = match[3]
      .replace(/R\$\s*[\d.,]+\s*$/, '')
      .trim();
    if (/^Pagamento da fatura|fatura de /.test(description)) continue;

    const negative = isNegativeLine(line);
    const amount = extractAmountAtEnd(line);
    const month = parseInt(match[2], 10);
    if (!amount || !description || month < 1 || month > 12) continue;

    entries.push({
      day: parseInt(match[1], 10),
      month,
      year: resolveYear(month, referenceDate),
      description,
      amount: negative ? -amount : amount,
    });
  }
  return entries;
}

// Bradesco: "30/10 IFD*IRMAOS MUFFATO SA CURITIBA 456,59"
// Linhas de pagamento ("PAGTO. POR DEB EM C/C ... 5.624,87 -") são descartadas.
// Algumas linhas quebram em várias — quando uma linha datada não termina em
// valor, ela fica "pendente" até aparecer uma linha de continuação com valor.
const BRADESCO_CITIES = new Set([
  'CURITIBA', 'SAO', 'PAULO', 'OSASCO', 'IBITINGA', 'BELO', 'HORIZONT', 'HORIZONTE',
  'CABREUVA', 'ARAPONGAS', 'VILA', 'OLIMPIA', 'ITAJAI', 'UNIAO', 'DA',
  'JOSE', 'DO', 'CAMPO', 'GRANDE', 'PARANAGUA', 'PONTA', 'GROSSA',
]);

function cleanBradescoDescription(text: string): string {
  const tokens = text.split(/\s+/).filter(Boolean)
    // Remove fragmentos de data de parcela grudados ao nome ("MERCADO03/0").
    .map(t => t.replace(/\d{2}\/\d{1,2}$/, ''))
    // Remove tokens que são datas de parcela ("02/02", "01/11") ou valores.
    .filter(t =>
      t !== '' &&
      !/^\d{2}\/\d{2}$/.test(t) &&
      !/^\d{1,3}(?:\.\d{3})*,\d{2}$/.test(t)
    );
  // Remove cidade no final (tokens conhecidos em sequência, de trás para frente).
  while (tokens.length > 0 && BRADESCO_CITIES.has(tokens[tokens.length - 1])) {
    tokens.pop();
  }
  return tokens.join(' ').trim();
}

function parseBradesco(lines: string[], referenceDate: Date): RawEntry[] {
  const entries: RawEntry[] = [];
  let pending: { day: number; month: number; description: string } | null = null;

  const lineRe = /^(\d{2})\/(\d{2})\s+(.*)$/;
  const bareMoneyRe = /^(?:[A-Z\s.]*\s)?((?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})$/;

  for (const line of lines) {
    // Continuação de linha quebrada contendo apenas cidade + valor.
    if (pending) {
      const bare = bareMoneyRe.exec(line.trim());
      if (bare) {
        const amount = parseMoney(bare[1]);
        if (amount > 0) {
          const month = pending.month;
          entries.push({
            day: pending.day,
            month,
            year: resolveYear(month, referenceDate),
            description: cleanBradescoDescription(pending.description + ' ' + line),
            amount,
          });
          pending = null;
          continue;
        }
      }
    }

    const match = lineRe.exec(line);
    if (!match) continue;

    const rest = match[3].trim();
    const month = parseInt(match[2], 10);
    const day = parseInt(match[1], 10);
    if (month < 1 || month > 12) continue;

    // Pagamentos e débitos não são itens da fatura.
    if (/PAGTO|PAGAMENTO|DEB EM C\/C|DEBITO AUTOMAT/i.test(rest)) continue;

    const amount = extractAmountAtEnd(line.replace(/\s*-\s*$/, ''));
    if (!amount) {
      // Guarda como pendente — a próxima linha pode conter o valor quebrado.
      pending = { day, month, description: rest };
      continue;
    }

    entries.push({
      day,
      month,
      year: resolveYear(month, referenceDate),
      description: cleanBradescoDescription(rest),
      amount: isNegativeLine(line) ? -amount : amount,
    });
  }
  return entries;
}

// ---------- Normalização da descrição para o nome do item ----------

// Remove o prefixo mascarado do cartão ("•••• 1398") e menções a parcela
// ("- Parcela 3/10" no Nubank, "Parcela 3 de 8" no Mercado Pago/Bradesco).
function cleanItemDescription(description: string): string {
  const cleaned = description
    .replace(/•+ ?\d+\s*/g, '')
    .replace(/[-–]?\s*Parcela\s+\d+\s*(?:\/|de)\s*\d+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  // No Mercado Pago, "PAGAMENTO" é a parcela de um parcelamento de fatura.
  return /^PAGAMENTO$/i.test(cleaned) ? 'Fatura parcelada' : cleaned;
}

// ---------- Estornos como crédito ----------

// Palavras genéricas que não identificam o estabelecimento no texto do estorno.
const REFUND_STOPWORDS = new Set(['ESTORNO', 'DE', 'DA', 'DO', 'AJUSTE', 'CREDITO', 'REEMBOLSO']);

function descriptionTokens(text: string): Set<string> {
  return new Set(
    normalize(text)
      .split(/[^A-Z0-9]+/)
      .filter(t => t.length >= 4 && !REFUND_STOPWORDS.has(t))
  );
}

/**
 * Aplica lançamentos negativos (estornos) como crédito sobre a compra
 * correspondente, casando palavras-chave da descrição. Crédito sem par
 * é ignorado — a diferença permanece no restante ("Outros").
 */
function applyRefundCredits(entries: RawEntry[]): { purchases: RawEntry[]; credits: number; unapplied: number } {
  const purchases = entries.filter(e => e.amount > 0);
  const refunds   = entries.filter(e => e.amount < 0);
  let credits = 0;
  let unapplied = 0;

  for (const refund of refunds) {
    const tokens = descriptionTokens(refund.description);
    const value = -refund.amount;
    // Entre as compras do mesmo estabelecimento, aplica o crédito na de valor
    // mais próximo do estorno — normalmente a própria compra cancelada.
    let target: RawEntry | null = null;
    let bestDelta = Number.POSITIVE_INFINITY;
    for (const p of purchases) {
      if (p.amount <= 0) continue;
      if (![...tokens].some(t => descriptionTokens(p.description).has(t))) continue;
      const delta = Math.abs(p.amount - value);
      if (delta < bestDelta) { bestDelta = delta; target = p; }
    }
    if (!target) { unapplied++; continue; }
    const credit = Math.min(value, target.amount);
    target.amount = Math.round((target.amount - credit) * 100) / 100;
    credits++;
  }
  return { purchases: purchases.filter(p => p.amount > 0), credits, unapplied };
}

// ---------- Total declarado na fatura ----------

function detectInvoiceTotal(allText: string, issuer: InvoiceIssuer): number | null {
  const patterns: Record<InvoiceIssuer, RegExp> = {
    'nubank'      : /Total a pagar\s+R\$\s*([\d.,]+)/,
    'mercado-pago': /Total a pagar\s*[\s\S]{0,4}?\s*R\$\s*([\d.,]+)/,
    // Bradesco traz "Total da fatura em real 2.586,81" — sem "R$".
    'bradesco'    : /Total da fatura(?:\s+em real)?\s+(?:R\$\s*)?([\d.,]+)/,
  };
  const match = patterns[issuer].exec(allText);
  return match ? parseMoney(match[1]) : null;
}

// ---------- API pública ----------

/**
 * Importa uma fatura em PDF e devolve os itens no mesmo formato do
 * CSV importado pelo CardDetailModal. O emissor é detectado
 * automaticamente pelo conteúdo do documento.
 *
 * @param file          arquivo .pdf selecionado pelo usuário
 * @param referenceDate data da transação da fatura no Vaulto — usada
 *                      para resolver o ano das compras (opcional).
 */
export async function parseInvoicePdf(
  file: File,
  referenceDate?: string
): Promise<ParsedInvoice> {
  const lines = await extractPdfLines(file);
  const ref = referenceDate ? new Date(referenceDate) : new Date();
  const safeRef = isNaN(ref.getTime()) ? new Date() : ref;
  return parseInvoiceText(lines.join('\n'), safeRef);
}

/**
 * Executa o reconhecimento de emissor e o parsing sobre o texto já
 * extraído do PDF. Separado da extração para permitir depuração e
 * testes diretos sobre o texto da fatura.
 */
export function parseInvoiceText(allText: string, referenceDate: Date): ParsedInvoice {
  // Normaliza o sinal de menos tipográfico usado nas faturas do Nubank.
  allText = allText.replace(/\u2212/g, '-');
  const lines = allText.split('\n').map(l => l.trim()).filter(Boolean);
  const { issuer, label } = detectIssuer(allText);

  const rawEntries =
    issuer === 'nubank'       ? parseNubank(lines, referenceDate)
    : issuer === 'mercado-pago' ? parseMercadoPago(lines, referenceDate)
    :                           parseBradesco(lines, referenceDate);

  const warnings: string[] = [];
  if (rawEntries.filter(e => e.amount > 0).length === 0) {
    throw new Error(
      `Fatura ${label} reconhecida, mas nenhuma transação foi encontrada. ` +
      'O PDF pode ser escaneado (imagem) — exporte a versão com texto e tente novamente.'
    );
  }

  const { purchases, credits, unapplied } = applyRefundCredits(rawEntries);
  const skippedRefunds = credits + unapplied;
  if (credits > 0 || unapplied > 0) {
    const parts: string[] = [];
    if (credits > 0)   parts.push(`${credits} estorno(s) aplicado(s) como crédito na compra correspondente`);
    if (unapplied > 0) parts.push(`${unapplied} estorno(s) sem compra correspondente ficará em "Outros"`);
    warnings.push(parts.join(' · ') + '.');
  }

  const invoiceTotal = detectInvoiceTotal(allText, issuer);
  const itemsSum = purchases.reduce((s, e) => s + e.amount, 0);
  if (invoiceTotal !== null && itemsSum > invoiceTotal + 0.01) {
    warnings.push(
      `A soma dos itens extraídos (${itemsSum.toFixed(2)}) é maior que o total da fatura ` +
      `(${invoiceTotal.toFixed(2)}). Revise os itens antes de salvar.`
    );
  }

  const items: ParsedInvoiceItem[] = purchases.map(e => ({
    name    : `${pad2(e.day)}/${pad2(e.month)} ${cleanItemDescription(e.description)}`.slice(0, 120),
    amount  : Math.round(e.amount * 100) / 100,
    category: inferCategory(e.description),
  }));

  return {
    issuer,
    issuerLabel: label,
    invoiceTotal,
    items,
    skippedRefunds,
    warnings,
  };
}
