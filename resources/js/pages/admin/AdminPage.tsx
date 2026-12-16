import { useEffect, useMemo, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import type { Product, Sale } from '../../types/types';
import { products as seedProducts } from '../../data/products';
import { createSampleSales } from '../cashier/SalesHistoryPage';
import AdminLayout from '../../layouts/AdminLayout';
import AdminDashboard from './AdminDashboard';
import AdminProducts from './AdminProducts';
import AdminLowStock from './AdminLowStock';
import AdminAlmostExpiry from './AdminAlmostExpiry';
import AdminReports from './AdminReports';
import AdminEndOfDay from './AdminEndOfDay';
import AdminStaff from './AdminStaff';
import AdminSettings from './AdminSettings';
import AdminOperations, { type OperationsTab } from './AdminOperations';
import type { AdminSection, SettingsData, StaffMember } from './types';
import { canAccessAny } from '../../lib/permissions';

export type AdminPageProps = {
    onBack?: () => void;
    onSalesHistory?: () => void;
    onLogout?: () => void;
    staff?: StaffMember[];
    supplierOptions?: { name: string }[];
    productCategories?: { id: number; name: string }[];
    shifts?: { id: number; cashier: string; role: string; openedAt: string | null; openingCash: number; closedAt: string | null; countedCash: number | null; expectedCash: number; open: boolean }[];
    initialProducts?: Product[];
    mpesaSales?: { id: number; receiptNo: string; createdAt: string | null; items: { name: string; quantity: number }[]; mpesaAmount: number }[];
    expiryLots?: { id: number; productName: string; sku: string | null; expiryDate: string | null; quantityRemaining: number; daysRemaining: number }[];
    expiryPagination?: { currentPage: number; lastPage: number; total: number } | null;
    expiryOrder?: 'shortest' | 'longest';
    productsPagination?: { currentPage: number; lastPage: number; total: number; search: string } | null;
    initialSettings?: SettingsData | null;
    shopName?: string;
    initialSection?: AdminSection;
    initialOperationsTab?: OperationsTab;
    initialDarkTheme?: boolean;
    initialAddProduct?: boolean;
};

const load = <T,>(key: string, fallback: T): T => {
    try {
        const stored = localStorage.getItem(key);
        return stored ? (JSON.parse(stored) as T) : fallback;
    } catch {
        return fallback;
    }
};

const save = (key: string, value: unknown) => {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Keep the current session state if storage is unavailable.
    }
};

const todayKey = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export default function AdminPage({ onBack, onSalesHistory, onLogout, staff: initialStaff = [], supplierOptions = [], productCategories = [], productsPagination, shifts = [], initialProducts, mpesaSales = [], expiryLots = [], expiryPagination = null, expiryOrder = 'shortest', initialSettings, shopName, initialSection = 'Dashboard', initialOperationsTab, initialDarkTheme = false, initialAddProduct = false }: AdminPageProps) {
    const { shopName: sharedShopName, auth, dashboardData, reportsData } = usePage<{ shopName?: string; auth?: { isAdmin?: boolean; permissions?: string[] }; dashboardData?: { total: number; profit?: number | null; itemsSold: number; transactions: number; cash: number; mpesa: number; topProducts: { name: string; quantity: number }[]; lowStock: { id: number; name: string; stock: number; reorderLevel: number }[] } | null; reportsData?: { rows: { name: string; sales: number; transactions: number }[]; period: 'Today' | '7 days' | '30 days' | 'Custom'; group: 'day' | 'product' | 'cashier'; start: string; end: string; currentPage: number; lastPage: number; total: number } | null }>().props;
    const sectionPermissions: Record<AdminSection, string[]> = {
        Dashboard: ['dashboard.view'],
        Products: ['products.view'],
        'Low stock': ['stock.view'],
        'Almost expiry': ['stock.view'],
        Reports: ['reports.view'],
        'End of day': ['reports.view'],
        Operations: ['discount.approve', 'sales.view_all', 'sales.void', 'sales.refund', 'suppliers.manage', 'activity.view', 'reports.view', 'roles.manage', 'settings.manage', 'stock.view', 'sale.sell'],
        Staff: ['staff.manage'],
        Settings: ['settings.manage'],
    };
    const defaultSection = (['Dashboard', 'Products', 'Low stock', 'Almost expiry', 'Reports', 'Operations', 'Staff', 'Settings'] as AdminSection[])
        .find((candidate) => canAccessAny(auth, sectionPermissions[candidate])) ?? 'Dashboard';
    const sectionRoutes: Record<AdminSection, string> = {
        Dashboard: '/admin/dashboard',
        Products: '/admin/products',
        'Low stock': '/admin/low-stock',
        'Almost expiry': '/admin/almost-expiry',
        Reports: '/admin/reports',
        Operations: '/admin/operations',
        'End of day': '/admin/end-of-day',
        Staff: '/admin/staff',
        Settings: '/admin/settings',
    };
    const navigateSection = (nextSection: AdminSection) => router.get(sectionRoutes[nextSection], {}, { preserveScroll: true });
    const currentShopName = shopName || sharedShopName;
    const section = canAccessAny(auth, sectionPermissions[initialSection]) ? initialSection : defaultSection;
    const [sales, setSales] = useState<Sale[]>(() =>
        load('pos-sales-history', createSampleSales()),
    );
    const [inventory, setInventory] = useState<Product[]>(() => initialProducts ?? seedProducts);
    useEffect(() => {
        if (initialProducts) setInventory(initialProducts);
    }, [initialProducts]);
    const [staff, setStaff] = useState<StaffMember[]>(initialStaff);
    useEffect(() => setStaff(initialStaff), [initialStaff]);
    const [shopSettings, setShopSettings] = useState<SettingsData>(() =>
        initialSettings ?? load('pos-settings', {
            shopName: currentShopName || 'Your shop',
            address: '',
            phone: '',
            header: '',
            footer: 'Thank you, come again',
            paper: '80mm',
            blockOutOfStock: true,
            allowDiscount: false,
            currency: 'KES',
        }),
    );
    useEffect(() => {
        if (initialSettings) {
            setShopSettings(initialSettings);
            save('pos-settings', initialSettings);
        }
    }, [initialSettings]);
    useEffect(() => {
        if (currentShopName) {
            setShopSettings((settings) => ({ ...settings, shopName: currentShopName }));
        }
    }, [currentShopName]);
    const [toast, setToast] = useState('');
    const notify = (message: string) => {
        setToast(message);
        window.setTimeout(() => setToast(''), 2200);
    };
    const itemsToday = useMemo(
        () =>
            sales.filter(
                (sale) =>
                    todayKey(new Date(sale.createdAt)) === todayKey(new Date()),
            ),
        [sales],
    );
    const grossToday = itemsToday
        .filter((sale) => sale.status === 'completed')
        .reduce((sum, sale) => sum + sale.total, 0);
    const transactionsToday = itemsToday.filter(
        (sale) => sale.status === 'completed',
    ).length;
    const lowStock = inventory.filter(
        (product) => product.active && product.stock <= product.reorderLevel,
    );
    const updateInventory = (next: Product[]) => {
        setInventory(next);
    };
    const updateSales = (next: Sale[]) => {
        setSales(next);
        save('pos-sales-history', next);
    };
    const updateStaff = (next: StaffMember[]) => {
        setStaff(next);
        save('pos-staff', next);
    };
    const updateSettings = (next: SettingsData) => {
        router.put('/admin/settings', next, {
            preserveScroll: true,
            onSuccess: () => {
                setShopSettings(next);
                save('pos-settings', next);
                notify('Settings saved');
            },
        });
    };

    let page: ReactNode;
    if (!canAccessAny(auth, sectionPermissions[section])) {
        page = <section className="admin-card"><p className="admin-muted">You do not have access to this section.</p></section>;
    } else switch (section) {
        case 'Dashboard':
            page = (
                <AdminDashboard
                    dashboard={dashboardData ?? { total: grossToday, profit: null, itemsSold: 0, transactions: transactionsToday, cash: 0, mpesa: 0, topProducts: [] }}
                    lowStock={dashboardData?.lowStock ?? lowStock}
                    onProducts={() => navigateSection('Products')}
                />
            );
            break;
        case 'Products':
            page = (
                <AdminProducts
                    products={inventory}
                    pagination={productsPagination ?? undefined}
                    onSave={updateInventory}
                    notify={notify}
                    initialAdding={initialAddProduct}
                    supplierOptions={supplierOptions}
                    productCategories={productCategories}
                />
            );
            break;
        case 'Low stock':
            page = <AdminLowStock products={inventory} pagination={productsPagination ?? undefined} />;
            break;
        case 'Almost expiry':
            page = <AdminAlmostExpiry lots={expiryLots} pagination={expiryPagination ?? undefined} order={expiryOrder} />;
            break;
        case 'Reports':
            page = (
                <AdminReports
                    data={reportsData ?? null}
                    onEndOfDay={() => navigateSection('End of day')}
                />
            );
            break;
        case 'Operations':
            page = (
                <AdminOperations
                    products={inventory}
                    onProducts={updateInventory}
                    onGoProducts={() => navigateSection('Products')}
                    onGoStaff={() => navigateSection('Staff')}
                    sales={sales}
                    onSales={updateSales}
                    settings={shopSettings}
                    onSettings={updateSettings}
                    notify={notify}
                    shifts={shifts}
                    mpesaSales={mpesaSales}
                    initialTab={initialOperationsTab}
                />
            );
            break;
        case 'End of day':
            page = (
                <AdminEndOfDay
                    sales={itemsToday}
                    onBack={() => navigateSection('Reports')}
                />
            );
            break;
        case 'Staff':
            page = (
                <AdminStaff
                    staff={staff}
                    onSave={updateStaff}
                    notify={notify}
                />
            );
            break;
        case 'Settings':
            page = (
                <AdminSettings
                    settings={shopSettings}
                    onSave={updateSettings}
                />
            );
            break;
    }

    return (
        <AdminLayout
            section={section}
            shopName={shopSettings.shopName}
            toast={toast}
            onNavigate={navigateSection}
            onBack={onBack ?? (() => { window.location.href = '/'; })}
            onSalesHistory={onSalesHistory ?? (() => {})}
            onLogout={onLogout ?? (() => router.post('/logout'))}
            initialDarkTheme={initialDarkTheme}
        >
            {page}
        </AdminLayout>
    );
}
