import type { ReactNode } from 'react';
import {
    BarChart3,
    Boxes,
    LayoutDashboard,
    LogOut,
    Settings as SettingsIcon,
    ShoppingCart,
    Users,
} from 'lucide-react';
import type { AdminSection } from '../pages/admin/types';

interface Props {
    children: ReactNode;
    section: AdminSection;
    shopName: string;
    toast: string;
    onNavigate: (section: AdminSection) => void;
    onBack: () => void;
    onLogout: () => void;
}

const navigation: {
    label: Exclude<AdminSection, 'End of day'>;
    icon: typeof LayoutDashboard;
}[] = [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Products', icon: Boxes },
    { label: 'Reports', icon: BarChart3 },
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
    onLogout,
}: Props) {
    return (
        <div className="admin-shell">
            <aside className="admin-sidebar">
                <div className="admin-brand-lockup">
                    <span className="admin-brandmark">S</span>
                    <span><strong>Shopkeeper</strong><small>MANAGER WORKSPACE</small></span>
                </div>
                <strong className="admin-shop-name">
                    {shopName || '[SHOP NAME]'}
                </strong>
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
                <button className="admin-back" onClick={onBack}>
                    <ShoppingCart size={16} />
                    Back to sale
                </button>
            </aside>
            <main className="admin-main">
                <header className="admin-mobile-head">
                    <div className="admin-mobile-brand"><span className="admin-brandmark">S</span><strong>{shopName || '[SHOP NAME]'}</strong></div>
                    <button onClick={onBack}><ShoppingCart size={15} /> Sale</button>
                </header>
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
            <button
                className="admin-logout"
                aria-label="Log out"
                onClick={onLogout}
            >
                <LogOut size={17} />
            </button>
        </div>
    );
}
