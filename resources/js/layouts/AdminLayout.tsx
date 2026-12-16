import type { ReactNode } from 'react';
import {
    BarChart3,
    Boxes,
    AlertTriangle,
    CalendarDays,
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
    UserRound,
    Menu,
    Maximize2,
    Store,
    ChevronDown,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import type { AdminSection } from '../pages/admin/types';
import { canAccess, canAccessAny } from '../lib/permissions';

interface Props {
    children: ReactNode;
    section: AdminSection | null;
    shopName: string;
    toast: string;
    onNavigate: (section: AdminSection) => void;
    onBack: () => void;
    onSalesHistory: () => void;
    onLogout: () => void;
    initialDarkTheme?: boolean;
    profileActive?: boolean;
}

const navigation: {
    label: Exclude<AdminSection, 'End of day'>;
    icon: typeof LayoutDashboard;
}[] = [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Products', icon: Boxes },
    { label: 'Low stock', icon: AlertTriangle },
    { label: 'Almost expiry', icon: CalendarDays },
    { label: 'Reports', icon: BarChart3 },
    { label: 'Operations', icon: ClipboardList },
    { label: 'Staff', icon: Users },
    { label: 'Settings', icon: SettingsIcon },
];

const sectionPermissions: Record<Exclude<AdminSection, 'End of day'>, string[]> = {
    Dashboard: ['dashboard.view'],
    Products: ['products.view'],
    'Low stock': ['stock.view'],
    'Almost expiry': ['stock.view'],
    Reports: ['reports.view'],
    Operations: ['discount.approve', 'sales.view_all', 'sales.void', 'sales.refund', 'suppliers.manage', 'activity.view', 'reports.view', 'roles.manage', 'settings.manage', 'stock.view', 'sale.sell'],
    Staff: ['staff.manage'],
    Settings: ['settings.manage'],
};

export default function AdminLayout({
    children,
    section,
    shopName,
    toast,
    onNavigate,
    onBack,
    onSalesHistory,
    onLogout,
    initialDarkTheme = false,
    profileActive = false,
}: Props) {
    const { auth } = usePage<{ auth?: { permissions?: string[]; isAdmin?: boolean; user?: { name?: string } } }>().props;
    const visibleNavigation = navigation.filter(({ label }) => canAccessAny(auth, sectionPermissions[label]));
    const canSeeHistory = canAccessAny(auth, ['sales.view_own', 'sales.view_all']);
    const canSeeNotifications = canAccessAny(auth, ['stock.view', 'activity.view', 'discount.approve', 'sales.view_all']);
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
        try { return localStorage.getItem('pos-admin-sidebar-collapsed') === 'true'; } catch { return false; }
    });
    const toggleSidebar = () => setSidebarCollapsed((collapsed) => {
        const next = !collapsed;
        try { localStorage.setItem('pos-admin-sidebar-collapsed', String(next)); } catch { /* keep the in-page toggle working */ }
        return next;
    });
    const [notificationItems, setNotificationItems] = useState<{ title: string; detail: string; id?: number; read?: boolean }[]>([]);
    const [notificationCount, setNotificationCount] = useState(0);
    const [dark, setDark] = useState(() => {
        try { return localStorage.getItem('pos-admin-theme') === 'dark' || initialDarkTheme; } catch { return initialDarkTheme; }
    });
    const toggleTheme = () => setDark((current) => {
        const next = !current;
        try { localStorage.setItem('pos-admin-theme', next ? 'dark' : 'light'); } catch { /* theme still works for this session */ }
        return next;
    });
    const refreshNotifications = async () => {
        if (canAccess(auth, 'stock.view')) {
            try {
                const response = await fetch('/notifications', { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' } });
                if (!response.ok) throw new Error('Unable to load notifications');
                const payload = await response.json() as { notifications?: { data?: { id: number; type: string; message: string; read_at: string | null; created_at: string }[] } };
                const rows = payload.notifications?.data ?? [];
                setNotificationItems(rows.slice(0, 7).map((row) => ({ title: row.type === 'expiry' ? 'Expiry warning' : 'Low stock', detail: row.message, id: row.id, read: Boolean(row.read_at) })));
                setNotificationCount(rows.filter((row) => !row.read_at).length);
                return;
            } catch {
                setNotificationItems([]);
                setNotificationCount(0);
                return;
            }
        }
        try {
            const activity = JSON.parse(localStorage.getItem('pos-activity-log') || '[]') as { action?: string; details?: string; time?: string }[];
            const payments = JSON.parse(localStorage.getItem('pos-mpesa-inbox') || '[]') as { status?: string; amount?: number }[];
            const discounts = JSON.parse(localStorage.getItem('pos-discount-requests') || '[]') as { status?: string; amount?: number; sale?: string }[];
            const unclaimed = payments.filter((item) => item.status === 'Unclaimed');
            const pending = discounts.filter((item) => item.status === 'Pending');
            const items = [
                ...(canAccess(auth, 'discount.approve') ? pending.slice(0, 3).map((item) => ({ title: 'Discount awaiting approval', detail: `${item.sale || 'Sale'} · KES ${Number(item.amount || 0).toLocaleString()}` })) : []),
                ...(canAccess(auth, 'sales.view_all') ? unclaimed.slice(0, 3).map((item) => ({ title: 'Unclaimed M-Pesa payment', detail: `KES ${Number(item.amount || 0).toLocaleString()}` })) : []),
                ...(canAccess(auth, 'activity.view') ? activity.slice(0, 4).map((item) => ({ title: item.action || 'Activity', detail: [item.time, item.details].filter(Boolean).join(' · ') })) : []),
            ].slice(0, 7);
            setNotificationItems(items);
            setNotificationCount((canAccess(auth, 'discount.approve') ? pending.length : 0) + (canAccess(auth, 'sales.view_all') ? unclaimed.length : 0));
        } catch {
            setNotificationItems([]);
            setNotificationCount(0);
        }
    };
    useEffect(() => {
        if (canSeeNotifications) void refreshNotifications();
    }, [canSeeNotifications]);
    return (
        <div className={`admin-shell${sidebarCollapsed ? ' sidebar-collapsed' : ''}`} data-theme={dark ? 'dark' : 'light'}>
            <header className="admin-topbar">
                <div className="admin-topbar-brand"><span className="admin-brandmark">{shopName?.[0]?.toUpperCase() || 'S'}</span><strong>{shopName || 'Your shop'}</strong><button aria-label={sidebarCollapsed ? 'Show navigation' : 'Hide navigation'} aria-expanded={!sidebarCollapsed} onClick={toggleSidebar}><Menu size={21} /></button></div>
                <div className="admin-branch-chip"><i /><Store size={16} /><strong>{shopName || 'Your shop'}</strong><span>Current branch</span></div>
                <div className="admin-topbar-actions">
                    {canAccess(auth, 'sale.sell') && <Link className="admin-pos-shortcut" href="/sale"><ShoppingCart size={18} />POS</Link>}
                    {canSeeNotifications && <div className="admin-notification-wrap admin-topbar-notification-wrap">
                        <button className={`admin-topbar-icon ${notificationsOpen ? 'active' : ''}`} aria-label={`Notifications${notificationCount ? `, ${notificationCount} pending` : ''}`} aria-expanded={notificationsOpen} onClick={() => { void refreshNotifications(); setNotificationsOpen((open) => !open); }}><Bell size={19} />{notificationCount > 0 && <b>{notificationCount > 99 ? '99+' : notificationCount}</b>}</button>
                        {notificationsOpen && <section className="admin-notification-panel" aria-label="Recent notifications">
                            <header><strong>Notifications</strong><button onClick={() => setNotificationsOpen(false)} aria-label="Close notifications"><X size={15} /></button></header>
                            {notificationItems.length ? notificationItems.map((item, index) => <button className="admin-notification-item" key={`${item.title}-${index}`} onClick={() => { setNotificationsOpen(false); if ('id' in item) { router.post(`/notifications/${item.id}/read`, {}, { preserveScroll: true, onSuccess: () => { void refreshNotifications(); } }); } else onNavigate('Operations'); }}>{item.title}<small>{item.detail}</small></button>) : <p className="admin-muted">You’re all caught up.</p>}
                            <button className="admin-notification-all" onClick={() => { setNotificationsOpen(false); if (canAccess(auth, 'stock.view')) router.get('/notifications'); else onNavigate('Operations'); }}>{canAccess(auth, 'stock.view') ? 'View all notifications' : 'View operations'}</button>
                        </section>}
                    </div>}
                    <button className="admin-fullscreen-button" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen(); }}><Maximize2 size={17} /><span>Fullscreen</span></button>
                    <Link className="admin-account-shortcut" href="/profile"><UserRound size={20} /><span>{auth?.user?.name || 'My profile'}</span><ChevronDown size={15} /></Link>
                </div>
            </header>
            <aside className="admin-sidebar">
                <div className="admin-brand-lockup">
                    <span className="admin-brandmark">{shopName?.[0]?.toUpperCase() || 'S'}</span>
                    <span><strong>POS {shopName || 'Your shop'}</strong></span>
                </div>
                <Link className="admin-user-summary" href="/profile"><span className="admin-user-avatar">{(auth?.user?.name || 'U').split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span><span><strong>{auth?.user?.name || 'User'}</strong><small>{shopName || 'Account'}</small></span></Link>
                <span className="admin-nav-caption">MANAGE YOUR BUSINESS</span>
                <nav>
                    {visibleNavigation.map(({ label, icon: Icon }) => (
                        <button
                            key={label}
                            className={
                                (!profileActive && section === label) ||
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
                <button className="admin-theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`}>
                    {dark ? <Sun size={16} /> : <Moon size={16} />}
                    {dark ? 'Light theme' : 'Dark theme'}
                </button>
                <Link className={`admin-back admin-profile-link${profileActive ? ' active' : ''}`} style={profileActive ? { background: '#e3e5e8', fontWeight: 700 } : undefined} href="/profile" aria-current={profileActive ? 'page' : undefined}><UserRound size={16} />{auth?.user?.name || 'My profile'}</Link>
                <button className="admin-back" onClick={onBack}>
                    <ShoppingCart size={16} />
                    Back to sale
                </button>
                {canSeeHistory && <button className="admin-back admin-history-link" onClick={onSalesHistory}>
                    <ReceiptText size={16} />
                    Sales history
                </button>}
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
                {canSeeHistory && <button className="admin-mobile-history" onClick={onSalesHistory}><ReceiptText size={15} /> Sales history</button>}
                <nav className="admin-mobile-nav" aria-label="Owner navigation">
                    {visibleNavigation.map(({ label, icon: Icon }) => (
                        <button key={label} className={!profileActive && (section === label || (section === 'End of day' && label === 'Reports')) ? 'active' : ''} onClick={() => onNavigate(label)}>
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
