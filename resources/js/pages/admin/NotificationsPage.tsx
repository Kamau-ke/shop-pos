import { Link, router } from '@inertiajs/react';

type NotificationRow = {
    id: number;
    type: 'low_stock' | 'expiry' | string;
    message: string;
    read_at: string | null;
    created_at: string;
};

type Page<T> = { data: T[]; current_page: number; last_page: number };

export default function NotificationsPage({ notifications }: { notifications: Page<NotificationRow> }) {
    return (
        <main className="admin-page notification-page">
            <header className="admin-page-header notification-page-header">
                <div><p className="eyebrow">STOCK</p><h1>Notifications</h1><p className="notification-intro">Stay on top of stock levels and upcoming expiry dates.</p></div>
                <Link className="admin-outline notification-back" href="/admin">Back to admin</Link>
            </header>
            <section className="admin-card notification-card">
                <div className="notification-section-heading"><div><h2>Stock alerts</h2><p>Recent updates for your shop</p></div><span>{notifications.data.length} alerts</span></div>
                {notifications.data.length === 0 ? <div className="notification-empty"><span>✓</span><strong>You’re all caught up</strong><p className="admin-muted">No stock notifications yet.</p></div> : (
                    <ul className="notification-list">
                        {notifications.data.map((notification) => (
                            <li key={notification.id} className={`notification-row${notification.read_at ? ' notification-read' : ''}`}>
                                <span className={`notification-icon${notification.type === 'expiry' ? ' expiry' : ''}`} aria-hidden="true">{notification.type === 'expiry' ? '⌛' : '!'}</span>
                                <div className="notification-content"><div className="notification-label-row"><strong>{notification.type === 'expiry' ? 'Expiry warning' : 'Low stock'}</strong><span className="notification-status">{notification.read_at ? 'Read' : 'New'}</span></div><p>{notification.message}</p><small>{new Date(notification.created_at).toLocaleString('en-KE')}</small></div>
                                {!notification.read_at && <button className="admin-outline notification-read-button" onClick={() => router.post(`/notifications/${notification.id}/read`)}>Mark read</button>}
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </main>
    );
}
