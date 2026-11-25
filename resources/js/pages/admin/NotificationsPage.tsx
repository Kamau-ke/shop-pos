import { router } from '@inertiajs/react';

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
        <main className="admin-page">
            <header className="admin-page-header">
                <div><p className="eyebrow">STOCK</p><h1>Notifications</h1></div>
                <a className="secondary" href="/admin">Back to admin</a>
            </header>
            <section className="admin-card">
                {notifications.data.length === 0 ? <p className="admin-muted">No stock notifications yet.</p> : (
                    <ul className="notification-list">
                        {notifications.data.map((notification) => (
                            <li key={notification.id} className={notification.read_at ? 'notification-read' : ''}>
                                <div><strong>{notification.type === 'expiry' ? 'Expiry warning' : 'Low stock'}</strong><p>{notification.message}</p><small>{new Date(notification.created_at).toLocaleString()}</small></div>
                                {!notification.read_at && <button className="secondary" onClick={() => router.post(`/notifications/${notification.id}/read`)}>Mark read</button>}
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </main>
    );
}
