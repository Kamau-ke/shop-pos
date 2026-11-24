import { LogOut, Settings2 } from 'lucide-react';
import { usePage } from '@inertiajs/react';

interface TopBarProps {
  heldCount: number;
  shiftOpen: boolean;
  onHeldSales: () => void;
  onAdmin: () => void;
  onLogout: () => void;
}

interface PageProps {
  shopName?: string;
  auth?: { user?: { name?: string } | null };
}

export default function TopBar({ heldCount, shiftOpen, onHeldSales, onAdmin, onLogout }: TopBarProps) {
  const { shopName, auth } = usePage<PageProps>().props;
  const title = shopName || 'Your shop';
  const cashier = auth?.user?.name || 'Alex Kimani';

  return (
    <header className="topbar">
      <div className="top-brand"><strong>{title}</strong></div>
      <div className="shift-status">Cashier: {cashier} <span>·</span> Shift {shiftOpen ? 'open' : 'closed'}</div>
      <div className="top-actions">
        <button className="held-btn admin-nav-btn" onClick={onAdmin}><Settings2 size={15} /> Admin</button>
        <span className="admin-only-note">admin only</span>
        <button className="held-btn" onClick={onHeldSales}>Held sales ({heldCount})</button>
        <button className="held-btn logout-nav-btn" onClick={onLogout}><LogOut size={15} /> Log out</button>
      </div>
    </header>
  );
}
