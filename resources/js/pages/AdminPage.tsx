import { useEffect, useMemo, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import type { Product, Sale } from '../types/types';
import { products as seedProducts } from '../data/products';
import { createSampleSales } from './SalesHistoryPage';
import AdminLayout from '../layouts/AdminLayout';
import AdminDashboard from './admin/AdminDashboard';
import AdminProducts from './admin/AdminProducts';
import AdminReports from './admin/AdminReports';
import AdminEndOfDay from './admin/AdminEndOfDay';
import AdminStaff from './admin/AdminStaff';
import AdminSettings from './admin/AdminSettings';
import AdminOperations from './admin/AdminOperations';
import type { AdminSection, SettingsData, StaffMember } from './admin/types';

type Props = {
    onBack?: () => void;
    onSalesHistory?: () => void;
    onLogout?: () => void;
    staff?: StaffMember[];
    shopName?: string;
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

export default function AdminPage({ onBack, onSalesHistory, onLogout, staff: initialStaff = [], shopName }: Props) {
    const sharedShopName = usePage<{ shopName?: string }>().props.shopName;
    const currentShopName = shopName || sharedShopName;
    const [section, setSection] = useState<AdminSection>('Dashboard');
    const [sales, setSales] = useState<Sale[]>(() =>
        load('pos-sales-history', createSampleSales()),
    );
    const [inventory, setInventory] = useState<Product[]>(() =>
        load('pos-products', seedProducts),
    );
    const [staff, setStaff] = useState<StaffMember[]>(initialStaff);
    useEffect(() => setStaff(initialStaff), [initialStaff]);
    const [shopSettings, setShopSettings] = useState<SettingsData>(() =>
        load('pos-settings', {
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
        save('pos-products', next);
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
        setShopSettings(next);
        save('pos-settings', next);
        notify('Settings saved');
    };

    let page: ReactNode;
    switch (section) {
        case 'Dashboard':
            page = (
                <AdminDashboard
                    sales={itemsToday}
                    total={grossToday}
                    transactions={transactionsToday}
                    lowStock={lowStock}
                    onProducts={() => setSection('Products')}
                />
            );
            break;
        case 'Products':
            page = (
                <AdminProducts
                    products={inventory}
                    onSave={updateInventory}
                    notify={notify}
                />
            );
            break;
        case 'Reports':
            page = (
                <AdminReports
                    sales={sales}
                    onEndOfDay={() => setSection('End of day')}
                />
            );
            break;
        case 'Operations':
            page = (
                <AdminOperations
                    products={inventory}
                    onProducts={updateInventory}
                    onGoProducts={() => setSection('Products')}
                    onGoStaff={() => setSection('Staff')}
                    sales={sales}
                    onSales={updateSales}
                    settings={shopSettings}
                    onSettings={updateSettings}
                    notify={notify}
                />
            );
            break;
        case 'End of day':
            page = (
                <AdminEndOfDay
                    sales={itemsToday}
                    onBack={() => setSection('Reports')}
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
            onNavigate={setSection}
            onBack={onBack ?? (() => { window.location.href = '/'; })}
            onSalesHistory={onSalesHistory ?? (() => {})}
            onLogout={onLogout ?? (() => router.post('/logout'))}
        >
            {page}
        </AdminLayout>
    );
}
