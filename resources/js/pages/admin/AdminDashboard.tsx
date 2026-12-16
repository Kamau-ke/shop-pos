import { money } from '../../data/products';
import AdminTitle from '../../components/admin/AdminTitle';
import { Banknote, ReceiptText, ShoppingCart, Smartphone } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { usePage } from '@inertiajs/react';

export default function AdminDashboard({
    dashboard,
    lowStock,
    onProducts,
}: {
    dashboard: { total: number; profit?: number | null; itemsSold: number; transactions: number; cash: number; mpesa: number; topProducts: { name: string; quantity: number }[] };
    lowStock: { id: number; name: string; stock: number }[];
    onProducts: () => void;
}) {
    const { auth, shopName } = usePage<{ auth?: { user?: { name?: string } }; shopName?: string }>().props;
    return (
        <>
            <AdminTitle
                title="Dashboard"
                right={
                    <span className="admin-muted">
                        Today · {new Date().toLocaleDateString('en-KE')}
                    </span>
                }
            />
            <section className="admin-welcome-banner"><span>SHOP OVERVIEW</span><h2>Welcome back, {auth?.user?.name || 'there'}{shopName ? ` to ${shopName}` : ''}</h2><p>Here’s how your business is doing today.</p></section>
            <div className="admin-stat-grid">
                <Stat label="Items sold" value={String(dashboard.itemsSold)} icon={ShoppingCart} tone="blue" />
                <Stat label="Transactions" value={String(dashboard.transactions)} icon={ReceiptText} tone="red" />
                <Stat label="Cash sales" value={money(dashboard.cash)} icon={Banknote} tone="green" />
                <Stat label="M-Pesa sales" value={money(dashboard.mpesa)} icon={Smartphone} tone="gold" />
            </div>
            <div className="admin-today-summary">
                <article className="admin-today-tile sale"><span><ShoppingCart size={23} /></span><div><small>TODAY'S SALE</small><strong>{money(dashboard.total)}</strong></div></article>
                {dashboard.profit !== undefined && dashboard.profit !== null && <article className="admin-today-tile profit"><span><Banknote size={23} /></span><div><small>TODAY'S PROFIT</small><strong>{money(dashboard.profit)}</strong></div></article>}
            </div>
            <div className="admin-dashboard-grid">
                <section className="admin-card">
                    <h2>Low stock</h2>
                    {lowStock.slice(0, 4).map((product) => (
                        <div className="admin-data-row" key={product.id}>
                            <span>{product.name}</span>
                            <strong>{product.stock} products</strong>
                        </div>
                    ))}
                    {lowStock.length === 0 && (
                        <p className="admin-muted">
                            No products need restocking.
                        </p>
                    )}
                    <button className="admin-outline full" onClick={onProducts}>
                        Restock now
                    </button>
                </section>
            </div>
            <section className="admin-card admin-top-products">
                <h2>Top products today</h2>
                {dashboard.topProducts.map(({ name, quantity }) => (
                    <div className="admin-data-row" key={name}>
                        <span>{name}</span>
                        <strong>{quantity} sold</strong>
                    </div>
                ))}
                {dashboard.topProducts.length === 0 && (
                    <p className="admin-muted">No completed sales yet.</p>
                )}
            </section>
        </>
    );
}

function Stat({ label, value, icon: Icon, tone }: { label: string; value: string; icon: LucideIcon; tone: 'blue' | 'red' | 'green' | 'gold' }) {
    return (
        <section className="admin-card admin-stat admin-kpi-card">
            <span className={`admin-kpi-icon ${tone}`}><Icon size={25} /></span>
            <div><span>{label}</span><strong>{value}</strong></div>
        </section>
    );
}
