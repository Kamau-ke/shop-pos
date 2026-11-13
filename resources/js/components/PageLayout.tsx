import type { ReactNode } from 'react';

interface PageLayoutProps {
  children: ReactNode;
  actions: ReactNode;
  className?: string;
  shopName?: string;
  cashierName?: string;
}

/** Shared page frame for cashier screens outside the active sale. */
export default function PageLayout({
  children,
  actions,
  className = '',
  shopName = 'Karibu Mart',
  cashierName = 'Alex Kimani',
}: PageLayoutProps) {
  return (
    <div className={`held-page ${className}`.trim()}>
      <header className="held-page-header">
        <strong className="held-shop">{shopName}</strong>
        <span className="held-cashier">Cashier: {cashierName} · Shift open</span>
        <div className="held-header-actions">{actions}</div>
      </header>
      {children}
    </div>
  );
}
