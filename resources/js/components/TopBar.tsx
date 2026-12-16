import { AlertTriangle, Boxes, Clock3, History, LogOut, PauseCircle, Settings2, ShoppingCart, Store } from 'lucide-react';
import { Link, usePage } from '@inertiajs/react';
import { canAccessAny } from '../lib/permissions';

export type CashierView = 'sale' | 'available' | 'low-stock' | 'held' | 'history' | 'profile';

interface TopBarProps {
  heldCount: number;
  shiftOpen: boolean;
  shiftDetails: string;
  activeView: CashierView;
  onSale: () => void;
  onAvailableProducts: () => void;
  onLowStock: () => void;
  onSalesHistory: () => void;
  onHeldSales: () => void;
  onAdmin: () => void;
  onShiftAction: () => void;
  onLogout: () => void;
}

interface PageProps {
  shopName?: string;
  auth?: { user?: { name?: string; role?: string } | null; isAdmin?: boolean; permissions?: string[] };
}

export function CashierActionBar({ heldCount, shiftOpen, shiftDetails, onHeldSales, onAdmin, onShiftAction }: Pick<TopBarProps, 'heldCount' | 'shiftOpen' | 'shiftDetails' | 'onHeldSales' | 'onAdmin' | 'onShiftAction'>) {
  const { auth } = usePage<PageProps>().props;
  const isCashier = auth?.user?.role?.toLowerCase() === 'cashier';
  const canHoldSales = canAccessAny(auth, ['sale.hold']);
  const canOpenAdmin = !isCashier && canAccessAny(auth, ['dashboard.view', 'products.view', 'reports.view', 'staff.manage', 'settings.manage', 'discount.approve', 'sales.view_all', 'sales.void', 'sales.refund', 'suppliers.manage', 'activity.view', 'roles.manage', 'stock.view']);

  return <header className="cashier-actionbar">
    <div className="cashier-context"><strong>{shiftOpen ? 'Shift open' : 'Shift closed'}</strong><span>{shiftDetails}</span></div>
    <nav className="cashier-horizontal-actions" aria-label="Cashier actions">
      {canHoldSales && <button className="cashier-horizontal-button" onClick={onHeldSales}><PauseCircle size={18} /><span>Held sales</span><b>{heldCount}</b></button>}
      {isCashier ? <button className="cashier-horizontal-button" onClick={onAdmin} disabled aria-disabled="true" title="Admin access is not available to cashiers"><Settings2 size={18} /><span>Admin</span></button> : canOpenAdmin && <button className="cashier-horizontal-button" onClick={onAdmin}><Settings2 size={18} /><span>Admin</span></button>}
      <button className="cashier-horizontal-button cashier-shift-action" onClick={onShiftAction}><Clock3 size={18} /><span>{shiftOpen ? 'Close shift' : 'Open shift'}</span></button>
    </nav>
  </header>;
}

export default function TopBar({ activeView, onSale, onAvailableProducts, onLowStock, onSalesHistory, onLogout }: TopBarProps) {
  const { shopName, auth } = usePage<PageProps>().props;
  const title = shopName || 'Your shop';
  const cashier = auth?.user?.name || 'Cashier';
  const initials = cashier.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase();

  return <aside className="cashier-sidebar">
    <div className="cashier-brand"><span className="cashier-brand-icon"><Store size={21} /></span><span><strong>{title}</strong><small>Point of sale</small></span></div>
    <Link className={`cashier-user cashier-user-profile${activeView === 'profile' ? ' active' : ''}`} style={activeView === 'profile' ? { background: '#2c812f', color: '#fff' } : undefined} href="/profile" aria-current={activeView === 'profile' ? 'page' : undefined} aria-label={`View ${cashier}'s profile`}><span className="cashier-avatar">{initials}</span><span><strong>{cashier}</strong><small>{auth?.user?.role || 'Account'}</small></span></Link>
    <nav className="cashier-nav" aria-label="Cashier navigation">
      <button className={activeView === 'sale' ? 'active' : ''} onClick={onSale}><ShoppingCart size={19} /><span>Sales table</span></button>
      <button className={activeView === 'available' ? 'active' : ''} onClick={onAvailableProducts}><Boxes size={19} /><span>Available stock</span></button>
      <button className={activeView === 'low-stock' ? 'active' : ''} onClick={onLowStock}><AlertTriangle size={19} /><span>Low on stock</span></button>
      <button className={activeView === 'history' ? 'active' : ''} onClick={onSalesHistory}><History size={19} /><span>Sales history</span></button>
    </nav>
    <div className="cashier-sidebar-bottom"><button className="cashier-side-action cashier-logout" onClick={onLogout}><LogOut size={18} /><span>Log out</span></button></div>
  </aside>;
}
