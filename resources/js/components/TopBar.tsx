import { LogOut, Settings2 } from 'lucide-react';
import { usePage } from '@inertiajs/react';
import { canAccessAny } from '../lib/permissions';

interface TopBarProps {
  heldCount: number;
  shiftOpen: boolean;
  shiftDetails: string;
  onHeldSales: () => void;
  onAdmin: () => void;
  onShiftAction: () => void;
  onLogout: () => void;
}

interface PageProps {
  shopName?: string;
  auth?: { user?: { name?: string; role?: string } | null; isAdmin?: boolean; permissions?: string[] };
}

export default function TopBar({ heldCount, shiftOpen, shiftDetails, onHeldSales, onAdmin, onShiftAction, onLogout }: TopBarProps) {
  const { shopName, auth } = usePage<PageProps>().props;
  const title = shopName || 'Your shop';
  const cashier = auth?.user?.name || 'Alex Kimani';
  const isCashier = auth?.user?.role?.toLowerCase() === 'cashier';
  const canOpenAdmin = !isCashier && canAccessAny(auth, ['dashboard.view', 'products.view', 'reports.view', 'staff.manage', 'settings.manage', 'discount.approve', 'sales.view_all', 'sales.void', 'sales.refund', 'suppliers.manage', 'activity.view', 'roles.manage', 'stock.view']);
  const canHoldSales = canAccessAny(auth, ['sale.hold']);

  return (
    <header className="topbar">
      <div className="top-brand"><strong>{title}</strong></div>
      <div className="shift-status">Cashier: {cashier} <span>·</span> Shift {shiftOpen ? 'open' : 'closed'} <span>·</span> {shiftDetails}</div>
      <div className="top-actions">
        {isCashier ? <button className="held-btn admin-nav-btn" onClick={onAdmin} disabled aria-disabled="true" title="Admin access is not available to cashiers"><Settings2 size={15} /> Admin</button> : canOpenAdmin && <button className="held-btn admin-nav-btn" onClick={onAdmin}><Settings2 size={15} /> Admin</button>}
        {canOpenAdmin && <span className="admin-only-note">admin tools</span>}
        <button className="held-btn" onClick={onShiftAction}>{shiftOpen ? 'Close shift' : 'Open shift'}</button>
        {canHoldSales && <button className="held-btn" onClick={onHeldSales}>Held sales ({heldCount})</button>}
        <button className="held-btn logout-nav-btn" onClick={onLogout}><LogOut size={15} /> Log out</button>
      </div>
    </header>
  );
}
