// ============================================================
// Topbar — navegação horizontal no topo da aplicação.
// Em repouso: barra compacta (52px) com apenas ícones.
// Ao hover: expande revelando labels, carteira, tema e usuário.
// ============================================================

import { useState } from 'react';
import { WalletWidget } from '@/components/WalletWidget/WalletWidget';
import { useTheme }     from '@/hooks/useTheme';
import styles from './Sidebar.module.scss';
import {
  LayoutDashboard, BarChart2, Settings, LogOut,
  Moon, Sun, Receipt, FileText, Landmark, Zap,
} from 'lucide-react';

// AppView define as telas disponíveis na aplicação.
export type AppView =
  | 'dashboard' | 'analytics' | 'transacoes'
  | 'relatorio' | 'compromissos' | 'quitacao' | 'settings';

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
        ? <><Sun  size={14} /><span>Tema claro</span></>
        : <><Moon size={14} /><span>Tema escuro</span></>}
    </button>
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
      {/* ── Linha sempre visível: logo + ícones + controles rápidos ── */}
      <div className={styles.topRow}>
        {/* Logo */}
        <div className={styles.logo}>
          <span className={styles.logoIcon}>₿</span>
          <span className={styles.logoText}>Finanças</span>
        </div>

        {/* Ícones de navegação */}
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

        {/* Direita: wallet compacta + user + logout */}
        <div className={styles.rightControls}>
          <ThemeToggle />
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

      {/* ── Linha expandida: ícones + labels + carteira ── */}
      <div className={styles.expandedRow}>
        {/* Nav com labels */}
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

        {/* Carteira */}
        <div className={styles.walletArea}>
          <WalletWidget />
        </div>
      </div>
    </header>
  );
}
