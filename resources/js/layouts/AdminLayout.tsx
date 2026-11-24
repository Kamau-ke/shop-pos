import type { ReactNode } from 'react';
import {
    BarChart3,
    Boxes,
    ClipboardList,
    LayoutDashboard,
    LogOut,
    ReceiptText,
    Settings as SettingsIcon,
    ShoppingCart,
    Users,
    Moon,
    Sun,
    Bell,
    X,
} from 'lucide-react';
import { useState } from 'react';
import type { AdminSection } from '../pages/admin/types';

interface Props {
    children: ReactNode;
    section: AdminSection;
    shopName: string;
    toast: string;
    onNavigate: (section: AdminSection) => void;
    onBack: () => void;
    onSalesHistory: () => void;
    onLogout: () => void;
}

const navigation: {
    label: Exclude<AdminSection, 'End of day'>;
    icon: typeof LayoutDashboard;
}[] = [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Products', icon: Boxes },
    { label: 'Reports', icon: BarChart3 },
    { label: 'Operations', icon: ClipboardList },
    { label: 'Staff', icon: Users },
    { label: 'Settings', icon: SettingsIcon },
];

export default function AdminLayout({
    children,
    section,
    shopName,
    toast,
    onNavigate,
    onBack,
    onSalesHistory,
    onLogout,
}: Props) {
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [notificationItems, setNotificationItems] = useState<{ title: string; detail: string }[]>([]);
    const [notificationCount, setNotificationCount] = useState(() => {
        try {
            const payments = JSON.parse(localStorage.getItem('pos-mpesa-inbox') || '[]') as { status?: string }[];
            const discounts = JSON.parse(localStorage.getItem('pos-discount-requests') || '[]') as { status?: string }[];
            return payments.filter((item) => item.status === 'Unclaimed').length + discounts.filter((item) => item.status === 'Pending').length;
        } catch { return 0; }
    });
    const [dark, setDark] = useState(() => {
        try { return localStorage.getItem('pos-admin-theme') === 'dark'; } catch { return false; }
    });
    const toggleTheme = () => setDark((current) => {
        const next = !current;
        try { localStorage.setItem('pos-admin-theme', next ? 'dark' : 'light'); } catch { /* theme still works for this session */ }
        return next;
    });
    const refreshNotifications = () => {
        try {
            const activity = JSON.parse(localStorage.getItem('pos-activity-log') || '[]') as { action?: string; details?: string; time?: string }[];
            const payments = JSON.parse(localStorage.getItem('pos-mpesa-inbox') || '[]') as { status?: string; amount?: number }[];
            const discounts = JSON.parse(localStorage.getItem('pos-discount-requests') || '[]') as { status?: string; amount?: number; sale?: string }[];
            const unclaimed = payments.filter((item) => item.status === 'Unclaimed');
            const pending = discounts.filter((item) => item.status === 'Pending');
            const items = [
                ...pending.slice(0, 3).map((item) => ({ title: 'Discount awaiting approval', detail: `${item.sale || 'Sale'} · KES ${Number(item.amount || 0).toLocaleString()}` })),
                ...unclaimed.slice(0, 3).map((item) => ({ title: 'Unclaimed M-Pesa payment', detail: `KES ${Number(item.amount || 0).toLocaleString()}` })),
                ...activity.slice(0, 4).map((item) => ({ title: item.action || 'Activity', detail: [item.time, item.details].filter(Boolean).join(' · ') })),
            ].slice(0, 7);
            setNotificationItems(items);
            setNotificationCount(pending.length + unclaimed.length);
        } catch {
            setNotificationItems([]);
            setNotificationCount(0);
        }
    };
    return (
        <div className="admin-shell" data-theme={dark ? 'dark' : 'light'}>
            <aside className="admin-sidebar">
                <div className="admin-brand-lockup">
                    <span className="admin-brandmark">{shopName?.[0]?.toUpperCase() || 'S'}</span>
                    <span><strong>POS {shopName || 'Your shop'}</strong></span>
                </div>
                <span className="admin-nav-caption">MANAGE YOUR BUSINESS</span>
                <nav>
                    {navigation.map(({ label, icon: Icon }) => (
                        <button
                            key={label}
                            className={
                                section === label ||
                                (section === 'End of day' &&
                                    label === 'Reports')
                                    ? 'active'
                                    : ''
                            }
                            onClick={() => onNavigate(label)}
                        >
                            <Icon size={17} />
                            {label}
                        </button>
                    ))}
                </nav>
                <div className="admin-notification-wrap">
                    <button className={`admin-notifications ${notificationsOpen ? 'active' : ''}`} onClick={() => { refreshNotifications(); setNotificationsOpen((open) => !open); }} aria-expanded={notificationsOpen} aria-label={`Notifications${notificationCount ? `, ${notificationCount} pending` : ''}`}>
                        <Bell size={17} /><span>Notifications</span>{notificationCount > 0 && <b>{notificationCount > 99 ? '99+' : notificationCount}</b>}
                    </button>
                    {notificationsOpen && <section className="admin-notification-panel" aria-label="Recent notifications">
                        <header><strong>Notifications</strong><button onClick={() => setNotificationsOpen(false)} aria-label="Close notifications"><X size={15} /></button></header>
                        {notificationItems.length ? notificationItems.map((item, index) => <button className="admin-notification-item" key={`${item.title}-${index}`} onClick={() => { setNotificationsOpen(false); onNavigate('Operations'); }}>{item.title}<small>{item.detail}</small></button>) : <p className="admin-muted">You’re all caught up.</p>}
                        <button className="admin-notification-all" onClick={() => { setNotificationsOpen(false); onNavigate('Operations'); }}>View operations</button>
                    </section>}
                </div>
                <button className="admin-theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`}>
                    {dark ? <Sun size={16} /> : <Moon size={16} />}
                    {dark ? 'Light theme' : 'Dark theme'}
                </button>
                <button className="admin-back" onClick={onBack}>
                    <ShoppingCart size={16} />
                    Back to sale
                </button>
                <button className="admin-back admin-history-link" onClick={onSalesHistory}>
                    <ReceiptText size={16} />
                    Sales history
                </button>
                <button className="admin-logout" onClick={onLogout}>
                    <LogOut size={16} />
                    Log out
                </button>
            </aside>
            <main className="admin-main">
                <header className="admin-mobile-head">
                    <div className="admin-mobile-brand"><span className="admin-brandmark">{shopName?.[0]?.toUpperCase() || 'S'}</span><strong>{shopName || 'Your shop'}</strong></div>
                    <button onClick={onBack}><ShoppingCart size={15} /> Sale</button>
                </header>
                <button className="admin-mobile-history" onClick={onSalesHistory}><ReceiptText size={15} /> Sales history</button>
                <nav className="admin-mobile-nav" aria-label="Owner navigation">
                    {navigation.map(({ label, icon: Icon }) => (
                        <button key={label} className={section === label || (section === 'End of day' && label === 'Reports') ? 'active' : ''} onClick={() => onNavigate(label)}>
                            <Icon size={16} /><span>{label}</span>
                        </button>
                    ))}
                </nav>
                {children}
                {toast && <div className="toast">{toast}</div>}
            </main>
        </div>
    );
}
