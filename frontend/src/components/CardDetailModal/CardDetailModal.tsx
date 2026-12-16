import { useEffect, useRef, useState } from 'react';
import type { CardDetail, CardDetailItem, ImportCardDetailInput } from '@/types/cardDetail';
import type { Transaction } from '@/types';
import { cardDetailService } from '@/services/cardDetailService';
import { transactionService } from '@/services/transactionService';
import { formatCurrency } from '@/utils/format';
import { parseInvoicePdf, type ParsedInvoice } from '@/utils/pdfInvoiceParser';
import styles from './CardDetailModal.module.scss';
import { X, Upload, Plus, Trash2, AlertCircle, CheckCircle, FileText } from 'lucide-react';

interface CardDetailModalProps {
  transaction : Transaction;  // fatura de cartão selecionada
  onClose     : () => void;
  onRefetch  ?: () => void;   // chamado após salvar para atualizar a lista
}

// Item editável no formulário — inclui id local para controle de chaves React
interface EditableItem extends CardDetailItem {
  localId: string;
}

type ImportMode = 'manual' | 'csv' | 'json' | 'pdf';

// CardDetailModal permite subcategorizar uma fatura de cartão de crédito.
// O usuário pode adicionar itens manualmente, importar via CSV ou JSON.
// A soma dos itens não pode ultrapassar o valor da fatura — o restante vira "Outros".
export function CardDetailModal({ transaction, onClose, onRefetch }: CardDetailModalProps) {
  const [mode, setMode]         = useState<ImportMode>('manual');
  const [items, setItems]       = useState<EditableItem[]>([]);
  const [existing, setExisting] = useState<CardDetail | null>(null);
  const [loading, setLoading]   = useState<boolean>(true);
  const [saving, setSaving]     = useState<boolean>(false);
  const [error, setError]       = useState<string | null>(null);
  const [success, setSuccess]   = useState<boolean>(false);
  const [parsing, setParsing]   = useState<boolean>(false);
  const [pdfInfo, setPdfInfo]   = useState<ParsedInvoice | null>(null);
  const fileRef                 = useRef<HTMLInputElement>(null);

  // Quando um PDF é importado, usa o total declarado no PDF como referência
  // para a barra de progresso e validação — a transação pode ter sido
  // cadastrada com centavos arredondados (ex: 2.586,00 vs 2.586,81 do PDF).
  const effectiveTotal = pdfInfo?.invoiceTotal ?? transaction.amount;
  const invoiceTotal   = transaction.amount;
  const allocatedSum   = items.reduce((s, i) => s + (parseFloat(String(i.amount)) || 0), 0);
  const remaining      = effectiveTotal - allocatedSum;

  // Carrega detalhes existentes ao abrir o modal
  useEffect(() => {
    cardDetailService.getByTransaction(transaction.id)
      .then(data => {
        if (data) {
          setExisting(data);
          // Pré-preenche os itens existentes (exclui "Outros" que é gerado automaticamente)
          const editable = data.items
            .filter(i => i.name !== 'Outros')
            .map(i => ({ ...i, localId: Math.random().toString(36).slice(2) }));
          setItems(editable);
        }
      })
      .finally(() => setLoading(false));
  }, [transaction.id]);

  function addItem(): void {
    setItems(prev => [...prev, {
      localId : Math.random().toString(36).slice(2),
      name    : '',
      amount  : 0,
      category: 'Outros',
    }]);
  }

  function removeItem(localId: string): void {
    setItems(prev => prev.filter(i => i.localId !== localId));
  }

  function updateItem(localId: string, field: keyof CardDetailItem, value: string | number): void {
    setItems(prev =>
      prev.map(i => i.localId === localId ? { ...i, [field]: value } : i)
    );
  }

  // Parseia CSV com colunas: nome,valor,categoria
  function parseCSV(text: string): EditableItem[] {
    return text.split('\n')
      .slice(1) // pula header
      .filter(l => l.trim())
      .map(line => {
        const [name, amount, category] = line.split(',').map(s => s.trim().replace(/"/g, ''));
        return {
          localId : Math.random().toString(36).slice(2),
          name    : name ?? '',
          amount  : parseFloat(amount) || 0,
          category: category ?? 'Outros',
        };
      })
      .filter(i => i.name && i.amount > 0);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>): void {
    const file = e.target.files?.[0];
    if (!file) return;

    // PDF de fatura — extração e parsing executados no próprio navegador.
    if (file.name.toLowerCase().endsWith('.pdf')) {
      setParsing(true);
      setError(null);
      setPdfInfo(null);
      parseInvoicePdf(file, transaction.date)
        .then(result => {
          setPdfInfo(result);
          setItems(result.items.map(i => ({ ...i, localId: Math.random().toString(36).slice(2) })));
          if (result.warnings.length > 0) setError(result.warnings.join(' '));
        })
        .catch(err => {
          setError(err instanceof Error ? err.message : 'Erro ao ler o PDF da fatura.');
        })
        .finally(() => setParsing(false));
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const raw = ev.target?.result as string;
      try {
        if (file.name.toLowerCase().endsWith('.csv')) {
          setItems(parseCSV(raw));
        } else {
          // JSON: aceita array de { name, amount, category }
          const parsed = JSON.parse(raw.replace(/,(\s*[}\]])/g, '$1')) as CardDetailItem[];
          setItems(parsed.map(i => ({ ...i, localId: Math.random().toString(36).slice(2) })));
        }
        setError(null);
      } catch {
        setError('Erro ao ler o arquivo. Verifique o formato.');
      }
    };
    reader.readAsText(file);
  }

  async function handleSave(): Promise<void> {
    setError(null);

    const validItems = items.filter(i => i.name.trim() && parseFloat(String(i.amount)) > 0);
    if (validItems.length === 0) {
      setError('Adicione pelo menos um item com nome e valor válido.');
      return;
    }

    const sum = validItems.reduce((s, i) => s + parseFloat(String(i.amount)), 0);
    if (sum > effectiveTotal + 0.01) {
      setError(`A soma dos itens (${formatCurrency(sum)}) ultrapassa o valor da fatura (${formatCurrency(effectiveTotal)}).`);
      return;
    }

    const input: ImportCardDetailInput = {
      items: validItems.map(({ name, amount, category }) => ({
        name,
        amount: parseFloat(String(amount)),
        category,
      })),
      invoice_total: effectiveTotal,
    };

    setSaving(true);
    try {
      // Se o total do PDF difere do valor cadastrado, corrige a transação primeiro.
      if (Math.abs(effectiveTotal - transaction.amount) > 0.001) {
        await transactionService.update(transaction.id, { amount: effectiveTotal });
      }
      await cardDetailService.import(transaction.id, input);
      onRefetch?.();
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  }

  const EXPENSE_CATS = [
    'Moradia','Alimentação','Transporte','Saúde','Educação',
    'Lazer','Vestuário','Assinaturas','Outros',
  ];

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={`${styles.modal} fade-in-scale`} onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Detalhes da Fatura</h2>
            <p className={styles.subtitle}>{transaction.title} · {formatCurrency(invoiceTotal)}</p>
          </div>
          <button className={styles.closeBtn} onClick={onClose}><X size={18} /></button>
        </div>

        {success ? (
          <div className={styles.successState}>
            <CheckCircle size={36} className={styles.successIcon} />
            <p className={styles.successTitle}>Detalhes salvos!</p>
            <p className={styles.successSub}>
              O restante de {formatCurrency(remaining < 0 ? 0 : remaining)} foi registrado como "Outros".
            </p>            <button className={styles.doneBtn} onClick={onClose}>Fechar</button>
          </div>
        ) : (
          <>
            {/* Barra de progresso da fatura */}
            <div className={styles.progressBar}>
              <div className={styles.progressLabels}>
                <span>Alocado: <strong className="mono">{formatCurrency(allocatedSum)}</strong></span>
                <span className={remaining < 0 ? styles.overLimit : ''}>
                  Restante: <strong className="mono">{formatCurrency(Math.max(0, remaining))}</strong>
                </span>
              </div>
              <div className={styles.progressTrack}>
                <div
                  className={`${styles.progressFill} ${remaining < 0 ? styles.progressOver : ''}`}
                  style={{ width: `${Math.min(100, (allocatedSum / effectiveTotal) * 100)}%` }}
                />
              </div>
            </div>

            {/* Modo de entrada */}
            <div className={styles.modeRow}>
              <div className={styles.modeTabs}>
                {(['manual', 'pdf', 'csv', 'json'] as ImportMode[]).map(m => (
                  <button
                    key={m}
                    className={`${styles.modeTab} ${mode === m ? styles.modeActive : ''}`}
                    onClick={() => setMode(m)}
                  >
                    {m === 'manual' ? 'Manual' : m.toUpperCase()}
                  </button>
                ))}
              </div>
              {(mode === 'csv' || mode === 'json' || mode === 'pdf') && (
                <button className={styles.uploadBtn} onClick={() => fileRef.current?.click()} disabled={parsing}>
                  <Upload size={14} /> {parsing ? 'Lendo PDF...' : 'Selecionar arquivo'}
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.csv,.json"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />
            </div>

            {mode === 'pdf' && items.length === 0 && !parsing && (
              <div className={styles.formatHint}>
                <p className={styles.hintLabel}>Faturas em PDF suportadas</p>
                <pre className={styles.hintCode}>{`Nubank · Mercado Pago · Bradesco Cartões\n\nO emissor é identificado automaticamente e cada compra\né importada com data, descrição, valor e categoria.\nEstornos e pagamentos são ignorados; juros e tarifas\nficam como "Outros" (restante da fatura).`}</pre>
              </div>
            )}

            {pdfInfo && (
              <div className={styles.formatHint}>
                <p className={styles.hintLabel}>
                  <FileText size={11} style={{ verticalAlign: '-1px' }} /> Fatura {pdfInfo.issuerLabel} · {pdfInfo.items.length} itens extraídos
                  {pdfInfo.invoiceTotal !== null && ` · total no PDF ${formatCurrency(pdfInfo.invoiceTotal)}`}
                </p>
              </div>
            )}

            {mode === 'csv' && items.length === 0 && (
              <div className={styles.formatHint}>
                <p className={styles.hintLabel}>Formato CSV esperado</p>
                <pre className={styles.hintCode}>{`nome,valor,categoria\nMercado,250.00,Alimentação\nFarmácia,80.50,Saúde`}</pre>
              </div>
            )}

            {mode === 'json' && items.length === 0 && (
              <div className={styles.formatHint}>
                <p className={styles.hintLabel}>Formato JSON esperado</p>
                <pre className={styles.hintCode}>{`[\n  { "name": "Mercado", "amount": 250, "category": "Alimentação" },\n  { "name": "Farmácia", "amount": 80.5, "category": "Saúde" }\n]`}</pre>
              </div>
            )}

            {/* Lista de itens editáveis */}
            {loading ? (
              <div className={styles.loadingItems}>
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className={`skeleton ${styles.itemSkeleton}`} />
                ))}
              </div>
            ) : (
              <div className={`${styles.itemList} scrollable`}>
                {existing && items.length === 0 && (
                  <p className={styles.emptyHint}>Fatura sem detalhes — adicione itens acima ou importe um arquivo.</p>
                )}
                {items.map(item => (
                  <div key={item.localId} className={styles.itemRow}>
                    <input
                      type="text"
                      className={styles.itemInput}
                      placeholder="Nome do gasto"
                      value={item.name}
                      onChange={e => updateItem(item.localId, 'name', e.target.value)}
                    />
                    <div className={styles.itemAmount}>
                      <span className={styles.amountPrefix}>R$</span>
                      <input
                        type="number"
                        className={`${styles.itemInput} ${styles.amountInput} mono`}
                        placeholder="0,00"
                        value={item.amount || ''}
                        onChange={e => updateItem(item.localId, 'amount', e.target.value)}
                        min="0.01" step="0.01"
                      />
                    </div>
                    <select
                      className={styles.itemSelect}
                      value={item.category}
                      onChange={e => updateItem(item.localId, 'category', e.target.value)}
                    >
                      {EXPENSE_CATS.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <button className={styles.removeBtn} onClick={() => removeItem(item.localId)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {mode === 'manual' && (
              <button className={styles.addItemBtn} onClick={addItem}>
                <Plus size={14} /> Adicionar item
              </button>
            )}

            {error && (
              <div className={styles.errorMsg}>
                <AlertCircle size={14} />{error}
              </div>
            )}

            <div className={styles.footer}>
              <button className={styles.cancelBtn} onClick={onClose}>Cancelar</button>
              <button
                className={styles.saveBtn}
                onClick={handleSave}
                disabled={saving || parsing || items.length === 0 || remaining < -0.01}
              >
                {saving ? 'Salvando...' : 'Salvar detalhes'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
