import { useState, type ReactNode } from 'react';
import TopBar, { CashierActionBar, type CashierView } from './TopBar';
import { Bell, Maximize2, Menu, ShoppingCart, Store, UserRound } from 'lucide-react';
import { Link, usePage } from '@inertiajs/react';
import { canAccess } from '../lib/permissions';

interface Props {
  children: ReactNode;
  activeView: CashierView;
  className?: string;
  heldCount: number;
  shiftOpen: boolean;
  shiftDetails: string;
  onSale: () => void;
  onAvailableProducts: () => void;
  onLowStock: () => void;
  onSalesHistory: () => void;
  onHeldSales: () => void;
  onAdmin: () => void;
  onShiftAction: () => void;
  onLogout: () => void;
}

export default function CashierLayout({ children, activeView, className = '', heldCount, shiftOpen, shiftDetails, onSale, onAvailableProducts, onLowStock, onSalesHistory, onHeldSales, onAdmin, onShiftAction, onLogout }: Props) {
  const { shopName, auth } = usePage<{ shopName?: string; auth?: { user?: { name?: string }; permissions?: string[] } }>().props;
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem('pos-cashier-sidebar-collapsed') === 'true'; } catch { return false; }
  });
  const toggleSidebar = () => setSidebarCollapsed(collapsed => {
    const next = !collapsed;
    try { localStorage.setItem('pos-cashier-sidebar-collapsed', String(next)); } catch { /* keep the in-page toggle working */ }
    return next;
  });
  const title = shopName || 'Your shop';
  const navigation = { activeView, onSale, onAvailableProducts, onLowStock, onSalesHistory, onLogout };
  const actions = { heldCount, shiftOpen, shiftDetails, onHeldSales, onAdmin, onShiftAction };

  return <div className={`app-shell${sidebarCollapsed ? ' sidebar-collapsed' : ''}`}>
    <header className="cashier-topbar">
      <div className="cashier-topbar-brand"><span className="cashier-topbar-mark">{title[0]?.toUpperCase() || 'S'}</span><strong>{title}</strong><button aria-label={sidebarCollapsed ? 'Show navigation' : 'Hide navigation'} aria-expanded={!sidebarCollapsed} onClick={toggleSidebar}><Menu size={21} /></button></div>
      <div className="cashier-branch-chip"><i role="img" aria-label="Online" title="Online" /><Store size={16} /><strong>{title}</strong><span>Current branch</span></div>
      <div className="cashier-topbar-actions">
        <Link className="cashier-top-pos" href="/sale"><ShoppingCart size={18} />POS</Link>
        {canAccess(auth, 'stock.view') && <Link className="cashier-top-icon" href="/notifications" aria-label="Notifications"><Bell size={19} /></Link>}
        <button className="cashier-top-fullscreen" aria-label="Toggle fullscreen" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen(); }}><Maximize2 size={18} /><span>Fullscreen</span></button>
        <Link className="cashier-top-account" href="/profile"><UserRound size={19} /><span>{auth?.user?.name || 'My profile'}</span></Link>
      </div>
    </header>
    <TopBar {...navigation} {...actions} />
    <section className="cashier-main">
      <CashierActionBar {...actions} />
      <div className={`cashier-page-content ${className}`.trim()}>{children}</div>
    </section>
  </div>;
}
