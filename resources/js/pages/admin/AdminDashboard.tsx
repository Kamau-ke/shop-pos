import type { Product, Sale } from '../../types/types';
import { money } from '../../data/products';
import AdminTitle from '../../components/admin/AdminTitle';

export default function AdminDashboard({
    sales,
    total,
    transactions,
    lowStock,
    onProducts,
}: {
    sales: Sale[];
    total: number;
    transactions: number;
    lowStock: Product[];
    onProducts: () => void;
}) {
    const cash = sales
        .filter((sale) => sale.status === 'completed')
        .flatMap((sale) => sale.payments)
        .filter((payment) => payment.method === 'cash')
        .reduce((sum, payment) => sum + payment.amount, 0);
    const mpesa = sales
        .filter((sale) => sale.status === 'completed')
        .flatMap((sale) => sale.payments)
        .filter((payment) => payment.method === 'mpesa')
        .reduce((sum, payment) => sum + payment.amount, 0);
    const hours = Array.from({ length: 8 }, (_, index) => ({
        hour: `${String(index + 9).padStart(2, '0')}:00`,
        amount: 0,
    }));
    sales
        .filter((sale) => sale.status === 'completed')
        .forEach((sale) => {
            const index = Math.max(
                0,
                Math.min(7, new Date(sale.createdAt).getHours() - 9),
            );
            hours[index].amount += sale.total;
        });
    const max = Math.max(...hours.map((item) => item.amount), 1);
    const productTotals = new Map<string, number>();
    sales
        .filter((sale) => sale.status === 'completed')
        .forEach((sale) =>
            sale.items.forEach((item) =>
                productTotals.set(
                    item.name,
                    (productTotals.get(item.name) ?? 0) + item.quantity,
                ),
            ),
        );
    const topProducts = [...productTotals.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);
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
            <div className="admin-stat-grid">
                <Stat label="Sales today" value={money(total)} />
                <Stat label="Transactions" value={String(transactions)} />
                <Stat label="Cash" value={money(cash)} />
                <Stat label="M-Pesa" value={money(mpesa)} />
            </div>
            <div className="admin-dashboard-grid">
                <section className="admin-card">
                    <h2>Sales by hour</h2>
                    <div className="admin-chart">
                        {hours.map((point) => (
                            <div className="chart-column" key={point.hour}>
                                <div
                                    className="chart-bar"
                                    style={{
                                        height: `${Math.max(4, (point.amount / max) * 100)}%`,
                                    }}
                                    title={money(point.amount)}
                                />
                                <span>{point.hour.slice(0, 2)}</span>
                            </div>
                        ))}
                    </div>
                </section>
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
                {topProducts.map(([name, quantity]) => (
                    <div className="admin-data-row" key={name}>
                        <span>{name}</span>
                        <strong>{quantity} sold</strong>
                    </div>
                ))}
                {topProducts.length === 0 && (
                    <p className="admin-muted">No completed sales yet.</p>
                )}
            </section>
        </>
    );
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <section className="admin-card admin-stat">
            <span>{label}</span>
            <strong>{value}</strong>
        </section>
    );
}
