import type { ReactNode } from 'react';
import { usePage } from '@inertiajs/react';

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
  const { shopName: shared, auth } = usePage<{ shopName?: string; auth?: { user?: { name?: string } | null } }>().props;
  const name = auth?.user?.name || cashierName;

  return (
    <div className={`held-page ${className}`.trim()}>
      <header className="held-page-header">
        <strong className="held-shop">{shopName || shared || 'Your shop'}</strong>
        <span className="held-cashier">Cashier: {name} · Shift open</span>
        <div className="held-header-actions">{onAdmin && <><button className="held-outline admin-nav-btn" onClick={onAdmin}>Admin</button><span className="admin-only-note">admin only</span></>}{actions}</div>
      </header>
      {children}
    </div>
  );
}
