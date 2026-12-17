// ============================================================
// Topbar — navegação horizontal no topo da aplicação.
// Em repouso (52px): logo | ícones de nav | mini-carteira | tema | usuário
// Ao hover: expande (~160px) mostrando labels e WalletWidget com edição
// ============================================================

import { useState } from 'react';
import { WalletWidget }  from '@/components/WalletWidget/WalletWidget';
import { useWallet }     from '@/hooks/useWallet';
import { useTheme }      from '@/hooks/useTheme';
import { formatCompact } from '@/utils/format';
import styles from './Sidebar.module.scss';
import {
  LayoutDashboard, BarChart2, Settings, LogOut,
  Moon, Sun, Receipt, FileText, Landmark, Zap, Wallet, TrendingUp,
} from 'lucide-react';

export type AppView =
  | 'dashboard' | 'analytics' | 'transacoes'
  | 'relatorio' | 'compromissos' | 'quitacao' | 'investimentos' | 'settings';

interface NavItem {
  label: string;
  view : AppView;
  icon : React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard',     view: 'dashboard',    icon: <LayoutDashboard size={18} style={{ color: '#A78BFA' }} /> },
  { label: 'Analytics',     view: 'analytics',    icon: <BarChart2       size={18} style={{ color: '#34D399' }} /> },
  { label: 'Transações',    view: 'transacoes',   icon: <Receipt         size={18} style={{ color: '#60A5FA' }} /> },
  { label: 'Relatório',     view: 'relatorio',    icon: <FileText        size={18} style={{ color: '#FBBF24' }} /> },
  { label: 'Compromissos',  view: 'compromissos', icon: <Landmark        size={18} style={{ color: '#F87171' }} /> },
  { label: 'Quitação',      view: 'quitacao',     icon: <Zap             size={18} style={{ color: '#FB923C' }} /> },
  { label: 'Investimentos', view: 'investimentos', icon: <TrendingUp     size={18} style={{ color: '#10B981' }} /> },
  { label: 'Configurações', view: 'settings',     icon: <Settings        size={18} style={{ color: '#94A3B8' }} /> },
];

function ThemeToggle() {
  const { isDark, toggle } = useTheme();
  return (
    <button
      className={styles.themeToggle}
      onClick={toggle}
      title={isDark ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
    >
      {isDark
        ? <><Sun size={14} /><span>Tema claro</span></>
        : <><Moon size={14} /><span>Tema escuro</span></>}
    </button>
  );
}

// Mini carteira sempre visível na topbar — apenas ícone + valor abreviado.
// Só exibe; a edição fica no WalletWidget completo do painel expandido.
function MiniWallet() {
  const { wallet, isLoading } = useWallet();
  return (
    <div className={styles.miniWallet} title="Carteira — expanda para editar">
      <span className={styles.miniWalletIcon}>
        <Wallet size={13} />
      </span>
      <div className={styles.miniWalletInfo}>
        <span className={styles.miniWalletLabel}>Carteira</span>
        <span className={`${styles.miniWalletValue} mono`}>
          {isLoading ? '—' : formatCompact(wallet.balance)}
        </span>
      </div>
    </div>
  );
}

interface SidebarProps {
  activeView  : AppView;
  onViewChange: (view: AppView) => void;
  userName    : string;
  onLogout    : () => void;
}

export function Sidebar({ activeView, onViewChange, userName, onLogout }: SidebarProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <header
      className={`${styles.sidebar} ${expanded ? styles.expanded : ''}`}
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
    >
      {/* ── Linha sempre visível ── */}
      <div className={styles.topRow}>
        {/* Logo */}
        <div className={styles.logo}>
          <span className={styles.logoIcon}>
            <svg width="16" height="16" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M6 8 L16 24 L26 8" stroke="white" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </span>
          <span className={styles.logoText}>Vaulto</span>
        </div>

        {/* Ícones de nav */}
        <nav className={styles.nav}>
          {NAV_ITEMS.map((item) => (
            <button
              key={item.view}
              className={`${styles.navItem} ${activeView === item.view ? styles.active : ''}`}
              onClick={() => onViewChange(item.view)}
              title={item.label}
            >
              <span className={styles.navIcon}>{item.icon}</span>
            </button>
          ))}
        </nav>

        {/* Direita: mini carteira | tema | usuário | logout */}
        <div className={styles.rightControls}>
          <MiniWallet />
          <div className={styles.separator} />
          <ThemeToggle />
          <div className={styles.separator} />
          <div className={styles.footer}>
            <div className={styles.userInfo}>
              <span className={styles.userName}>{userName}</span>
              <span className={styles.version}>v1.0.0</span>
            </div>
            <button className={styles.logoutBtn} onClick={onLogout} title="Sair">
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Linha expandida: labels + WalletWidget completo ── */}
      <div className={styles.expandedRow}>
        <nav className={styles.navExpanded}>
          {NAV_ITEMS.map((item) => (
            <button
              key={item.view}
              className={`${styles.navItemExpanded} ${activeView === item.view ? styles.active : ''}`}
              onClick={() => { onViewChange(item.view); setExpanded(false); }}
            >
              <span className={styles.navIcon}>{item.icon}</span>
              <span className={styles.navLabel}>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* WalletWidget completo com edição inline */}
        <div className={styles.walletArea}>
          <WalletWidget />
        </div>
      </div>
    </header>
  );
}
