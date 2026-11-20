// ============================================================
// MascotContext — canal de dados entre as telas e o mascote.
// Cada tela publica os valores que está exibindo para que o
// mascote sempre comente o que o usuário está vendo, e não
// dados de um endpoint com janela temporal diferente.
// ============================================================

import { createContext, useContext, useRef, useCallback, type ReactNode } from 'react';

// ---- Tipos de snapshot por tela ----

export interface DashboardSnapshot {
  view: 'dashboard';
  totalIncome: number;
  totalExpenses: number;
  balance: number;
  savingsRate: number;
  count: number;
  periodLabel: string; // ex: "Jan–Nov 2026"
}

export interface AnalyticsSnapshot {
  view: 'analytics';
  hasCritical: boolean;
  criticalTitle: string | undefined;
  projectionTrend: 'positive' | 'negative' | 'neutral' | undefined;
}

export type MascotSnapshot = DashboardSnapshot | AnalyticsSnapshot;

type SnapshotListener = (snapshot: MascotSnapshot) => void;

// ---- Tipo do contexto ----

interface MascotContextValue {
  /** Publica um snapshot dos dados da tela atual. */
  publish: (snapshot: MascotSnapshot) => void;
  /** Lê o snapshot mais recente publicado. */
  read: () => MascotSnapshot | null;
  /** Registra um listener que é chamado a cada novo publish. */
  subscribe: (listener: SnapshotListener) => () => void;
}

const MascotContext = createContext<MascotContextValue | null>(null);

// ---- Provider ----

export function MascotProvider({ children }: { children: ReactNode }) {
  const snapshotRef  = useRef<MascotSnapshot | null>(null);
  const listenersRef = useRef<Set<SnapshotListener>>(new Set());

  const publish = useCallback((snapshot: MascotSnapshot) => {
    snapshotRef.current = snapshot;
    listenersRef.current.forEach(fn => fn(snapshot));
  }, []);

  const read = useCallback(() => snapshotRef.current, []);

  const subscribe = useCallback((listener: SnapshotListener) => {
    listenersRef.current.add(listener);
    return () => { listenersRef.current.delete(listener); };
  }, []);

  return (
    <MascotContext.Provider value={{ publish, read, subscribe }}>
      {children}
    </MascotContext.Provider>
  );
}

// ---- Hooks ----

/** Usado pelas telas para publicar dados no mascote. */
export function useMascotPublish() {
  const ctx = useContext(MascotContext);
  if (!ctx) throw new Error('useMascotPublish must be used inside MascotProvider');
  return ctx.publish;
}

/** Usado pelo mascote para ler os dados publicados e subscrever atualizações. */
export function useMascotRead() {
  const ctx = useContext(MascotContext);
  if (!ctx) throw new Error('useMascotRead must be used inside MascotProvider');
  return { read: ctx.read, subscribe: ctx.subscribe };
}
