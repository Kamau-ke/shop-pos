import { useMemo, useState } from 'react';
import { usePage } from '@inertiajs/react';
import {
    ArrowUpRight,
    Boxes,
    BriefcaseBusiness,
    CalendarDays,
    ChevronDown,
    CircleAlert,
    Clock3,
    LayoutDashboard,
    ReceiptText,
    Users,
} from 'lucide-react';
import type { Product, Sale } from '../../types/types';
import { products as seedProducts, money } from '../../data/products';
import { createSampleSales } from '../cashier/SalesHistoryPage';

type Range = 'Today' | '7 days' | '30 days';

function load<T,>(key: string, fallback: T): T {
    try {
        const stored = localStorage.getItem(key);
        return stored ? (JSON.parse(stored) as T) : fallback;
    } catch {
        return fallback;
    }
}

function dateKey(date: Date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function OwnerPage() {
    const { shopName } = usePage<{ shopName?: string }>().props;
    const title = shopName || 'Your shop';
    const [range, setRange] = useState<Range>('7 days');
    const sales = useMemo(() => load<Sale[]>('pos-sales-history', createSampleSales()), []);
    const inventory = useMemo(() => load<Product[]>('pos-products', seedProducts), []);
    const days = range === 'Today' ? 1 : range === '7 days' ? 7 : 30;
    const startDate = new Date();
    startDate.setHours(0, 0, 0, 0);
    startDate.setDate(startDate.getDate() - (days - 1));

    const filteredSales = sales
        .filter((sale) => sale.status === 'completed' && new Date(sale.createdAt) >= startDate)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const revenue = filteredSales.reduce((sum, sale) => sum + sale.total, 0);
    const averageSale = filteredSales.length ? revenue / filteredSales.length : 0;
    const lowStock = inventory.filter((product) => product.active && product.stock <= product.reorderLevel);
    const stockValue = inventory.filter((product) => product.active).reduce((sum, product) => sum + product.stock * product.sellingPrice, 0);
    const chartDays = Array.from({ length: days === 1 ? 8 : 7 }, (_, index) => {
        const date = new Date(startDate);
        if (days === 1) {
            const hour = index + 9;
            const amount = filteredSales
                .filter((sale) => new Date(sale.createdAt).getHours() === hour)
                .reduce((sum, sale) => sum + sale.total, 0);
            return { date, amount, label: `${String(hour).padStart(2, '0')}:00` };
        }
        const firstDay = Math.floor((index * days) / 7);
        const nextDay = Math.max(firstDay + 1, Math.floor(((index + 1) * days) / 7));
        const bucketStart = new Date(startDate);
        bucketStart.setDate(bucketStart.getDate() + firstDay);
        const bucketEnd = new Date(startDate);
        bucketEnd.setDate(bucketEnd.getDate() + nextDay);
        const amount = filteredSales
            .filter((sale) => {
                const created = new Date(sale.createdAt);
                return created >= bucketStart && created < bucketEnd;
            })
            .reduce((sum, sale) => sum + sale.total, 0);
        return { date: bucketStart, amount, label: range === '7 days' ? bucketStart.toLocaleDateString('en-KE', { weekday: 'short' }) : bucketStart.toLocaleDateString('en-KE', { day: 'numeric', month: 'short' }) };
    });
    const maxAmount = Math.max(...chartDays.map((day) => day.amount), 1);
    const updatedAt = new Date().toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' });

    return (
        <div className="owner-page">
            <aside className="owner-sidebar">
                <div className="owner-brand"><span className="owner-mark">{title[0]?.toUpperCase() || 'S'}</span><span><strong>{title}</strong><small>OWNER WORKSPACE</small></span></div>
                <div className="owner-shop"><span className="owner-shop-icon">{title[0]?.toUpperCase() || 'S'}</span><span><strong>{title}</strong><small>Single location</small></span><ChevronDown size={15} /></div>
                <span className="owner-nav-caption">BUSINESS</span>
                <a className="owner-nav active" href="#overview"><LayoutDashboard size={17} />Overview</a>
                <a className="owner-nav" href="#inventory"><Boxes size={17} />Inventory</a>
                <a className="owner-nav" href="#team"><Users size={17} />Team</a>
                <a className="owner-nav" href="#sales"><ReceiptText size={17} />Sales activity</a>
                <div className="owner-sidebar-bottom"><div className="owner-profile"><span className="owner-avatar">OW</span><span><strong>Shop owner</strong><small>Owner account</small></span></div><a className="owner-ops-link" href="/admin/dashboard"><BriefcaseBusiness size={16} />Open manager workspace <ArrowUpRight size={14} /></a></div>
            </aside>

            <main className="owner-main" id="overview">
                <header className="owner-topbar"><div className="owner-breadcrumb">{title} <span>/</span> Owner</div><div className="owner-live"><i /> Store is open <span>·</span> Updated {updatedAt}</div></header>
                <section className="owner-heading"><div><span className="owner-eyebrow">{new Date().toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}</span><h1>Good afternoon, owner</h1><p>Here’s how your shop is doing.</p></div><a className="owner-primary-link" href="/admin/dashboard"><BriefcaseBusiness size={16} />Manager workspace <ArrowUpRight size={15} /></a></section>

                <section className="owner-metrics" aria-label="Business summary">
                    <article className="owner-metric"><span className="owner-metric-icon green"><ReceiptText size={17} /></span><span className="owner-metric-label">Sales revenue <small>· {range.toLowerCase()}</small></span><strong>{money(revenue)}</strong><small className="owner-metric-foot">Completed transactions only</small></article>
                    <article className="owner-metric"><span className="owner-metric-icon blue"><ShoppingBagIcon /></span><span className="owner-metric-label">Transactions</span><strong>{filteredSales.length}</strong><small className="owner-metric-foot">In the selected period</small></article>
                    <article className="owner-metric"><span className="owner-metric-icon amber"><CalendarDays size={17} /></span><span className="owner-metric-label">Average sale</span><strong>{money(averageSale)}</strong><small className="owner-metric-foot">Revenue per transaction</small></article>
                    <article className="owner-metric"><span className="owner-metric-icon purple"><Boxes size={17} /></span><span className="owner-metric-label">Stock at retail value</span><strong>{money(stockValue)}</strong><small className="owner-metric-foot">Across {inventory.filter((product) => product.active).length} active products</small></article>
                </section>

                <section className="owner-primary-grid">
                    <article className="owner-card owner-sales-chart" id="sales">
                        <div className="owner-card-heading"><div><h2>Sales overview</h2><p>Completed sales revenue over time</p></div><div className="owner-range-tabs" role="group" aria-label="Sales period">{(['Today', '7 days', '30 days'] as Range[]).map((item) => <button key={item} className={range === item ? 'active' : ''} onClick={() => setRange(item)}>{item}</button>)}</div></div>
                        <div className="owner-chart-summary"><strong>{money(revenue)}</strong><span>Total revenue</span></div>
                        <div className="owner-bars" aria-label="Sales chart">{chartDays.map((day, index) => <div className="owner-bar-column" key={`${dateKey(day.date)}-${index}`}><strong>{day.amount ? money(day.amount) : ''}</strong><div className="owner-bar-track"><i style={{ height: `${Math.max(day.amount ? 8 : 3, (day.amount / maxAmount) * 100)}%` }} /></div><span>{day.label}</span></div>)}</div>
                    </article>
                    <article className="owner-card owner-attention" id="inventory"><div className="owner-card-heading"><div><h2>Needs attention</h2><p>Inventory running low</p></div><span className="owner-alert-count">{lowStock.length}</span></div>{lowStock.length ? lowStock.slice(0, 4).map((product) => <div className="owner-stock-row" key={product.id}><span className="owner-stock-dot"><CircleAlert size={15} /></span><span><strong>{product.name}</strong><small>Reorder level {product.reorderLevel}</small></span><b>{product.stock} left</b></div>) : <div className="owner-all-good">All active products are above their reorder levels.</div>}<a className="owner-card-link" href="/admin/low-stock">Review inventory <ArrowUpRight size={14} /></a></article>
                </section>

                <section className="owner-bottom-grid">
                    <article className="owner-card owner-recent"><div className="owner-card-heading"><div><h2>Recent sales</h2><p>Latest completed transactions</p></div><a href="/admin/reports">View reports <ArrowUpRight size={14} /></a></div><div className="owner-table-scroll"><table><thead><tr><th>Receipt</th><th>Time</th><th>Items</th><th>Payment</th><th className="align-right">Total</th></tr></thead><tbody>{filteredSales.slice(0, 5).map((sale) => <tr key={sale.id}><td><strong>{sale.receiptNo}</strong></td><td>{new Date(sale.createdAt).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', hour12: false })}</td><td>{sale.items.reduce((sum, item) => sum + item.quantity, 0)}</td><td><span className="owner-payment-pill">{sale.payments.map((payment) => payment.method === 'mpesa' ? 'M-Pesa' : payment.method).join(', ')}</span></td><td className="align-right"><strong>{money(sale.total)}</strong></td></tr>)}</tbody></table>{filteredSales.length === 0 && <div className="owner-empty">No completed sales in this period.</div>}</div></article>
                    <article className="owner-card owner-team" id="team"><div className="owner-card-heading"><div><h2>Your team</h2><p>People with access to the shop</p></div><Users size={17} className="owner-team-icon" /></div><div className="owner-team-count"><strong>{load<{ active: boolean }[]>('pos-staff', [{ active: true }, { active: true }, { active: true }]).filter((member) => member.active).length}</strong><span>active team members</span></div><div className="owner-team-detail"><span className="owner-team-dot" />Managers and cashiers can be reviewed in the manager workspace.</div><a className="owner-card-link" href="/admin/staff">Manage team <ArrowUpRight size={14} /></a></article>
                </section>
                <footer className="owner-footer"><span><Clock3 size={13} /> Data shown is stored on this device</span><span>Owner view · {title}</span></footer>
            </main>
        </div>
    );
}

function ShoppingBagIcon() {
    return <ReceiptText size={17} />;
}
