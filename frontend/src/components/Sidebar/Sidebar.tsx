// ============================================================
// Sidebar — menu lateral de navegação principal da aplicação.
// Contém Dashboard, Analytics e Configurações.
// Inclui o WalletWidget, toggle de tema e rodapé com logout.
// ============================================================

import { useState } from 'react';
import { WalletWidget } from '@/components/WalletWidget/WalletWidget';
import { useTheme }     from '@/hooks/useTheme';
import styles from './Sidebar.module.scss';
import { LayoutDashboard, BarChart2, Settings, LogOut, Moon, Sun, Receipt, FileText, Landmark, Menu, Zap } from 'lucide-react';

// AppView define as telas disponíveis na aplicação.
// Exportado daqui pois é o ponto central de navegação.
export type AppView = 'dashboard' | 'analytics' | 'transacoes' | 'relatorio' | 'compromissos' | 'quitacao' | 'settings';

// NavItem define a estrutura de cada item de navegação da sidebar.
interface NavItem {
  label : string;
  view  : AppView;
  icon  : React.ReactNode;
}

// Lista de itens de navegação — extensível para novas telas.
const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard',     view: 'dashboard',    icon: <LayoutDashboard size={16} style={{ color: '#A78BFA' }} /> },
  { label: 'Analytics',     view: 'analytics',    icon: <BarChart2       size={16} style={{ color: '#34D399' }} /> },
  { label: 'Transações',    view: 'transacoes',   icon: <Receipt         size={16} style={{ color: '#60A5FA' }} /> },
  { label: 'Relatório',     view: 'relatorio',    icon: <FileText        size={16} style={{ color: '#FBBF24' }} /> },
  { label: 'Compromissos',  view: 'compromissos', icon: <Landmark        size={16} style={{ color: '#F87171' }} /> },
  { label: 'Quitação',      view: 'quitacao',     icon: <Zap             size={16} style={{ color: '#FB923C' }} /> },
  { label: 'Configurações', view: 'settings',     icon: <Settings        size={16} style={{ color: '#94A3B8' }} /> },
];

// ThemeToggle — botão de alternância entre tema dark e light.
// Usa o hook useTheme para ler o tema atual e aplicar a troca.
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

// Props da Sidebar
interface SidebarProps {
  activeView   : AppView;
  onViewChange : (view: AppView) => void;
  userName     : string;
  onLogout     : () => void;
}

// Sidebar é um componente controlado — o App.tsx gerencia qual tela está ativa.
// Analogia Angular: componente de navegação com [routerLink] e [routerLinkActive].
export function Sidebar({ activeView, onViewChange, userName, onLogout }: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  function handleNav(view: AppView) {
    onViewChange(view);
    setMobileOpen(false);
  }

  return (
    <>
      <button className={styles.hamburger} onClick={() => setMobileOpen(o => !o)} aria-label="Menu">
        <Menu size={20} />
      </button>

      {mobileOpen && <div className={styles.overlay} onClick={() => setMobileOpen(false)} />}

      <aside className={`${styles.sidebar} ${mobileOpen ? styles.sidebarOpen : ''}`}>
      {/* Logo */}
      <div className={styles.logo}>
        <span className={styles.logoIcon}>₿</span>
        <span className={styles.logoText}>Finanças</span>
      </div>

      {/* Zona de Navegação */}
      <div className={styles.zone}>
        <nav className={styles.nav}>
          <span className={styles.navLabel}>Menu</span>
          {NAV_ITEMS.map((item) => (
            <button
              key={item.view}
              className={`${styles.navItem} ${activeView === item.view ? styles.active : ''}`}
              onClick={() => handleNav(item.view)}
            >
              <span className={styles.navIcon}>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Zona de Carteira — saldo manual sempre visível */}
      <div className={styles.zone}>
        <div className={styles.walletArea}>
          <WalletWidget />
        </div>
      </div>

      {/* Zona de Usuário — toggle de tema + rodapé */}
      <div className={styles.zone}>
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
    </aside>
  </>
  );
}
