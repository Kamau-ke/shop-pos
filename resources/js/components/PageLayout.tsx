import type { ReactNode } from 'react';
import { usePage } from '@inertiajs/react';
import { canAccessAny } from '../lib/permissions';
import { money } from '../data/products';

interface PageLayoutProps {
  children: ReactNode;
  actions: ReactNode;
  className?: string;
  shopName?: string;
  cashierName?: string;
  onAdmin?: () => void;
}

/** Shared page frame for cashier screens outside the active sale. */
export default function PageLayout({
  children,
  actions,
  className = '',
  shopName,
  cashierName = 'Alex Kimani',
  onAdmin,
}: PageLayoutProps) {
  type ShiftRecord = { openingCash: number; countedCash: number | null; expectedCash: number; open: boolean };
  const { shopName: shared, auth, currentShift, shiftHistory = [] } = usePage<{ shopName?: string; auth?: { user?: { name?: string; role?: string } | null; isAdmin?: boolean; permissions?: string[] }; currentShift?: ShiftRecord | null; shiftHistory?: ShiftRecord[] }>().props;
  const name = auth?.user?.name || cashierName;
  const lastShift = shiftHistory[0];
  const shiftSummary = currentShift
    ? `Shift open · Opening ${money(currentShift.openingCash)} · Expected ${money(currentShift.expectedCash)}`
    : lastShift
      ? `Shift closed · Last opening ${money(lastShift.openingCash)} · Closing ${lastShift.countedCash === null ? '—' : money(lastShift.countedCash)}`
      : 'No shift recorded';
  const isCashier = auth?.user?.role?.toLowerCase() === 'cashier';
  const canOpenAdmin = !isCashier && canAccessAny(auth, ['dashboard.view', 'products.view', 'reports.view', 'staff.manage', 'settings.manage', 'discount.approve', 'sales.view_all', 'sales.void', 'sales.refund', 'suppliers.manage', 'activity.view', 'roles.manage', 'stock.view']);

  return (
    <div className={`held-page ${className}`.trim()}>
      <header className="held-page-header">
        <strong className="held-shop">{shopName || shared || 'Your shop'}</strong>
        <span className="held-cashier">Cashier: {name} · {shiftSummary}</span>
        <div className="held-header-actions">{onAdmin && (isCashier ? <button className="held-outline admin-nav-btn" onClick={onAdmin} disabled aria-disabled="true" title="Admin access is not available to cashiers">Admin</button> : canOpenAdmin && <><button className="held-outline admin-nav-btn" onClick={onAdmin}>Admin</button><span className="admin-only-note">admin only</span></>)}{actions}</div>
      </header>
      {children}
    </div>
  );
}
