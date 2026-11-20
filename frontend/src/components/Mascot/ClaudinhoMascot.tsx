// ============================================================
// ClaudinhoMascot — assistente virtual flutuante do sistema.
// Para dashboard e analytics, usa os dados publicados pelas telas
// via MascotContext — garantindo que a frase sempre reflita os filtros
// e valores que o usuário está vendo. Para as demais telas, usa
// chamadas leves e independentes ao service.
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { commitmentService }  from '@/services/commitmentService';
import { annualReportService } from '@/services/annualReportService';
import { useMascotRead }      from '@/contexts/MascotContext';
import { RobotAvatar }        from './RobotAvatar';
import {
  getDashboardMessage,
  getAnalyticsMessage,
  getCommitmentsMessage,
  getAnnualReportMessage,
  getGenericMessage,
  type MascotMessage,
} from './messages';
import { parseAndExecute } from './commandParser';
import { X, MessageCircle, Send } from 'lucide-react';
import styles from './ClaudinhoMascot.module.scss'; // nome interno mantido para não quebrar imports

interface ClaudinhoMascotProps {
  activeView: string;
}

const AUTO_COLLAPSE_MS = 8000;

export function ClaudinhoMascot({ activeView }: ClaudinhoMascotProps) {
  const [message, setMessage]   = useState<MascotMessage | null>(null);
  const [bubbleOpen, setBubbleOpen] = useState<boolean>(false);
  const [bounce, setBounce]     = useState<boolean>(false);
  const collapseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ---- Comando por texto (estilo Jarvis) ----
  const [commandOpen, setCommandOpen] = useState<boolean>(false);
  const [commandText, setCommandText] = useState<string>('');
  const [processing, setProcessing]   = useState<boolean>(false);

  const { read: readMascot, subscribe: subscribeMascot } = useMascotRead();

  // Carrega dados conforme a tela ativa e gera a mensagem certa.
  // Para dashboard e analytics, lê o snapshot publicado pela própria tela
  // (via MascotContext) para garantir que a frase reflita os filtros e
  // valores visíveis. Para as demais telas, usa chamadas leves ao service.
  useEffect(() => {
    let cancelled = false;

    async function loadMessage(): Promise<void> {
      try {
        if (activeView === 'dashboard') {
          // Aguarda até o snapshot ser publicado pela Dashboard (pode levar um ciclo de render)
          const tryRead = (attempt: number) => {
            if (cancelled) return;
            const snap = readMascot();
            if (snap && snap.view === 'dashboard') {
              setMessage(getDashboardMessage(
                snap.balance,
                snap.count,
                snap.periodLabel,
                snap.totalIncome,
                snap.totalExpenses,
                snap.savingsRate,
              ));
              return;
            }
            // Tenta novamente após 300ms por até 3 tentativas
            if (attempt < 3) {
              setTimeout(() => tryRead(attempt + 1), 300);
            }
          };
          tryRead(0);
          return;
        }

        if (activeView === 'analytics') {
          const tryRead = (attempt: number) => {
            if (cancelled) return;
            const snap = readMascot();
            if (snap && snap.view === 'analytics') {
              setMessage(getAnalyticsMessage(snap.hasCritical, snap.criticalTitle, snap.projectionTrend));
              return;
            }
            if (attempt < 3) {
              setTimeout(() => tryRead(attempt + 1), 300);
            }
          };
          tryRead(0);
          return;
        }

        if (activeView === 'compromissos') {
          const commitments = await commitmentService.getAll();
          if (cancelled) return;

          // So celebra quitacao se foi atualizada nas ultimas 24h --
          // evita repetir a mesma festa toda vez que a tela e visitada.
          const ONE_DAY_MS = 24 * 60 * 60 * 1000;
          const recentlyCompleted = commitments.find(c =>
            c.status === 'completed' &&
            Date.now() - new Date(c.updated_at).getTime() < ONE_DAY_MS
          );
          const almostThere = commitments.find(c =>
            c.status === 'active' &&
            c.total_installments > 0 &&
            c.paid_installments / c.total_installments >= 0.9
          );
          const activeCount = commitments.filter(c => c.status === 'active').length;

          setMessage(getCommitmentsMessage(
            recentlyCompleted?.name,
            almostThere?.name,
            activeCount >= 3,
            commitments.length > 0,
          ));
          return;
        }

        if (activeView === 'relatorio') {
          const report = await annualReportService.getAnnualReport();
          if (cancelled) return;
          setMessage(getAnnualReportMessage(
            report.monthly_breakdown.length,
            report.positive_months,
            report.negative_months,
            report.savings_rate,
          ));
          return;
        }

        const generic = getGenericMessage(activeView);
        if (generic) setMessage(generic);
      } catch {
        // Falha silenciosa -- o mascote simplesmente nao fala nada
        // nesse caso, sem quebrar a experiencia do usuario.
      }
    }

    loadMessage();
    return () => { cancelled = true; };
  }, [activeView, readMascot]);

  // Subscreve atualizações do snapshot — assim quando o usuário troca filtros
  // na mesma tela (sem mudar de view) o mascote atualiza a mensagem também.
  useEffect(() => {
    const unsubscribe = subscribeMascot((snap) => {
      if (snap.view === 'dashboard' && activeView === 'dashboard') {
        setMessage(getDashboardMessage(
          snap.balance,
          snap.count,
          snap.periodLabel,
          snap.totalIncome,
          snap.totalExpenses,
          snap.savingsRate,
        ));
      } else if (snap.view === 'analytics' && activeView === 'analytics') {
        setMessage(getAnalyticsMessage(snap.hasCritical, snap.criticalTitle, snap.projectionTrend));
      }
    });
    return unsubscribe;
  }, [activeView, subscribeMascot]);

  // Sempre que uma nova mensagem chega, abre a bolha com uma pequena
  // animacao e agenda o auto-colapso (mantendo o avatar visivel).
  useEffect(() => {
    if (!message) return;

    setBubbleOpen(true);
    setBounce(true);
    const bounceTimeout = setTimeout(() => setBounce(false), 600);

    if (collapseTimer.current) clearTimeout(collapseTimer.current);
    collapseTimer.current = setTimeout(() => setBubbleOpen(false), AUTO_COLLAPSE_MS);

    return () => {
      clearTimeout(bounceTimeout);
      if (collapseTimer.current) clearTimeout(collapseTimer.current);
    };
  }, [message]);

  function handleAvatarClick(): void {
    if (commandOpen) return; // evita reabrir bolha antiga enquanto digita comando
    if (!message) return;
    setBubbleOpen(prev => !prev);
    if (collapseTimer.current) clearTimeout(collapseTimer.current);
  }

  function handleDismiss(e: React.MouseEvent): void {
    e.stopPropagation();
    setBubbleOpen(false);
    if (collapseTimer.current) clearTimeout(collapseTimer.current);
  }

  function toggleCommand(): void {
    setCommandOpen(prev => !prev);
    setBubbleOpen(false);
    if (collapseTimer.current) clearTimeout(collapseTimer.current);
  }

  async function submitCommand(): Promise<void> {
    const text = commandText.trim();
    if (!text || processing) return;

    setProcessing(true);
    try {
      const result = await parseAndExecute(text);
      setMessage(result);
      setCommandText('');
      setCommandOpen(false);
    } finally {
      setProcessing(false);
    }
  }

  function handleCommandKeyDown(e: React.KeyboardEvent<HTMLInputElement>): void {
    if (e.key === 'Enter') submitCommand();
    if (e.key === 'Escape') setCommandOpen(false);
  }

  return (
    <div className={styles.wrapper}>
      {commandOpen ? (
        <div className={styles.commandBox}>
          <input
            type="text"
            className={styles.commandInput}
            placeholder='Ex: "gastei 30 em mercado hoje"'
            value={commandText}
            onChange={e => setCommandText(e.target.value)}
            onKeyDown={handleCommandKeyDown}
            disabled={processing}
            autoFocus
          />
          <button
            className={styles.commandSend}
            onClick={submitCommand}
            disabled={processing || !commandText.trim()}
            aria-label="Enviar comando"
          >
            <Send size={14} />
          </button>
          <span className={styles.bubbleTail} />
        </div>
      ) : (
        bubbleOpen && message && (
          <div className={`${styles.bubble} ${styles[`mood-${message.mood}`]}`}>
            <button className={styles.closeBtn} onClick={handleDismiss} aria-label="Fechar">
              <X size={12} />
            </button>
            <p className={styles.bubbleText}>{message.text}</p>
            <span className={styles.bubbleTail} />
          </div>
        )
      )}

      <div className={styles.avatarStack}>
        <button
          className={styles.commandToggle}
          onClick={toggleCommand}
          aria-label="Pedir algo ao Volty"
          title="Peça algo ao Volty"
        >
          <MessageCircle size={13} />
        </button>

        <button
          className={`${styles.avatarBtn} ${bounce ? styles.bounce : ''} ${processing ? styles.thinking : ''}`}
          onClick={handleAvatarClick}
          aria-label="Volty, o assistente"
        >
          <RobotAvatar size={48} />
        </button>
      </div>
      <span className={styles.label}>Volty</span>
    </div>
  );
}
