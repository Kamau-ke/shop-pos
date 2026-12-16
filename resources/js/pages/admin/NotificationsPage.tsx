import { Link, router, usePage } from '@inertiajs/react';
import AdminLayout from '../../layouts/AdminLayout';
import CashierLayout from '../../components/CashierLayout';

type NotificationRow = {
    id: number;
    type: 'low_stock' | 'expiry' | string;
    message: string;
    read_at: string | null;
    created_at: string;
};

type Page<T> = { data: T[]; current_page: number; last_page: number };
type Layout = { shopName: string; canOpenAdmin: boolean; shiftOpen: boolean; shiftDetails: string };

export default function NotificationsPage({ notifications, layout }: { notifications: Page<NotificationRow>; layout: Layout }) {
    const { auth } = usePage<{ auth?: { user?: { id?: number } } }>().props;
    const heldCount = (() => {
        try {
            const saved = localStorage.getItem(`pos-held-sales-${auth?.user?.id ?? 'local'}`);
            if (!saved) return 0;
            const data = JSON.parse(saved) as { date?: string; sales?: unknown[] };
            const now = new Date();
            const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            return data.date === today ? (data.sales?.length ?? 0) : 0;
        } catch { return 0; }
    })();
    const content = (
        <main className="admin-page notification-page" style={{ minHeight: 0, background: 'transparent' }}>
            <header className="admin-page-header notification-page-header">
                <div><p className="eyebrow">STOCK</p><h1>Notifications</h1><p className="notification-intro">Stay on top of stock levels and upcoming expiry dates.</p></div>
                <Link className="admin-outline notification-back" href={layout.canOpenAdmin ? '/admin' : '/sale'}>{layout.canOpenAdmin ? 'Back to admin' : 'Back to sale'}</Link>
            </header>
            <section className="admin-card notification-card">
                <div className="notification-section-heading"><div><h2>Stock alerts</h2><p>Recent updates for your shop</p></div><span>{notifications.data.length} alerts</span></div>
                {notifications.data.length === 0 ? <div className="notification-empty"><span>✓</span><strong>You’re all caught up</strong><p className="admin-muted">No stock notifications yet.</p></div> : (
                    <ul className="notification-list">
                        {notifications.data.map((notification) => (
                            <li key={notification.id} className={`notification-row${notification.read_at ? ' notification-read' : ''}`}>
                                <span className={`notification-icon${notification.type === 'expiry' ? ' expiry' : ''}`} aria-hidden="true">{notification.type === 'expiry' ? '⌛' : '!'}</span>
                                <div className="notification-content"><div className="notification-label-row"><strong>{notification.type === 'expiry' ? 'Expiry warning' : 'Low stock'}</strong><span className="notification-status">{notification.read_at ? 'Read' : 'New'}</span></div><p>{notification.message}</p><small>{new Date(notification.created_at).toLocaleString('en-KE')}</small></div>
                                {!notification.read_at && <button className="admin-outline notification-read-button" onClick={() => router.post(`/notifications/${notification.id}/read`, {}, { preserveScroll: true })}>Mark read</button>}
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </main>
    );

    if (layout.canOpenAdmin) return <AdminLayout section={null} shopName={layout.shopName} toast="" onNavigate={section => {
        const paths: Record<string, string> = { Dashboard: '/admin/dashboard', Products: '/admin/products', 'Low stock': '/admin/low-stock', 'Almost expiry': '/admin/almost-expiry', Reports: '/admin/reports', Operations: '/admin/operations', Staff: '/admin/staff', Settings: '/admin/settings', 'End of day': '/admin/end-of-day' };
        router.get(paths[section] || '/admin');
    }} onBack={() => router.get('/sale')} onSalesHistory={() => router.get('/admin/operations', { tab: 'sales' })} onLogout={() => router.post('/logout')}>{content}</AdminLayout>;

    return <CashierLayout activeView="notifications" className="cashier-subpage-content" heldCount={heldCount} shiftOpen={layout.shiftOpen} shiftDetails={layout.shiftDetails} onSale={() => router.get('/sale')} onAvailableProducts={() => router.get('/sale', { view: 'available' })} onLowStock={() => router.get('/sale', { view: 'low-stock' })} onSalesHistory={() => router.get('/sale', { view: 'history' })} onHeldSales={() => router.get('/sale', { view: 'held' })} onAdmin={() => router.get('/sale')} onShiftAction={() => router.get('/sale')} onLogout={() => router.post('/logout')}>{content}</CashierLayout>;
}
