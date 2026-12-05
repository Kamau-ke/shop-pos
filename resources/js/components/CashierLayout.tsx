import type { ReactNode } from 'react';
import TopBar, { CashierActionBar, type CashierView } from './TopBar';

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
  const navigation = { activeView, onSale, onAvailableProducts, onLowStock, onSalesHistory, onLogout };
  const actions = { heldCount, shiftOpen, shiftDetails, onHeldSales, onAdmin, onShiftAction };

  return <div className="app-shell">
    <TopBar {...navigation} {...actions} />
    <section className="cashier-main">
      <CashierActionBar {...actions} />
      <div className={`cashier-page-content ${className}`.trim()}>{children}</div>
    </section>
  </div>;
}
