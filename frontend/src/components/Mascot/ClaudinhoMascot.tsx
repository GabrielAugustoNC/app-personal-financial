// ============================================================
// ClaudinhoMascot — assistente virtual flutuante do sistema.
// Reage ao contexto da tela atual com mensagens curtas, lendo
// dados reais (saldo, projeção, pontos de atenção) sem duplicar
// o fetch pesado das páginas -- usa chamadas leves e independentes.
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { transactionService } from '@/services/transactionService';
import { analyticsService }   from '@/services/analyticsService';
import { RobotAvatar }        from './RobotAvatar';
import {
  getDashboardMessage,
  getAnalyticsMessage,
  getGenericMessage,
  type MascotMessage,
} from './messages';
import { X } from 'lucide-react';
import styles from './ClaudinhoMascot.module.scss';

interface ClaudinhoMascotProps {
  activeView: string;
}

const AUTO_COLLAPSE_MS = 8000;

export function ClaudinhoMascot({ activeView }: ClaudinhoMascotProps) {
  const [message, setMessage]   = useState<MascotMessage | null>(null);
  const [bubbleOpen, setBubbleOpen] = useState<boolean>(false);
  const [bounce, setBounce]     = useState<boolean>(false);
  const collapseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Carrega dados leves conforme a tela ativa e gera a mensagem certa.
  // Usa chamadas diretas ao service (nao os hooks pesados das paginas)
  // para nao duplicar fetch de toda a lista de transacoes/analytics.
  useEffect(() => {
    let cancelled = false;

    async function loadMessage(): Promise<void> {
      try {
        if (activeView === 'dashboard') {
          const summary = await transactionService.getSummary();
          if (cancelled) return;
          setMessage(getDashboardMessage(summary.balance, summary.count));
        } else if (activeView === 'analytics') {
          const overview = await analyticsService.getOverview(3);
          if (cancelled) return;
          const critical = overview.attention_points.find(p => p.level === 'critical');
          setMessage(getAnalyticsMessage(!!critical, critical?.title, overview.projection?.trend));
        } else {
          const generic = getGenericMessage(activeView);
          if (generic) setMessage(generic);
        }
      } catch {
        // Falha silenciosa -- o mascote simplesmente nao fala nada
        // nesse caso, sem quebrar a experiencia do usuario.
      }
    }

    loadMessage();
    return () => { cancelled = true; };
  }, [activeView]);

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
    if (!message) return;
    setBubbleOpen(prev => !prev);
    if (collapseTimer.current) clearTimeout(collapseTimer.current);
  }

  function handleDismiss(e: React.MouseEvent): void {
    e.stopPropagation();
    setBubbleOpen(false);
    if (collapseTimer.current) clearTimeout(collapseTimer.current);
  }

  return (
    <div className={styles.wrapper}>
      {bubbleOpen && message && (
        <div className={`${styles.bubble} ${styles[`mood-${message.mood}`]}`}>
          <button className={styles.closeBtn} onClick={handleDismiss} aria-label="Fechar">
            <X size={12} />
          </button>
          <p className={styles.bubbleText}>{message.text}</p>
          <span className={styles.bubbleTail} />
        </div>
      )}

      <button
        className={`${styles.avatarBtn} ${bounce ? styles.bounce : ''}`}
        onClick={handleAvatarClick}
        aria-label="Claudinho, o assistente"
      >
        <RobotAvatar size={48} />
      </button>
      <span className={styles.label}>Claudinho</span>
    </div>
  );
}
