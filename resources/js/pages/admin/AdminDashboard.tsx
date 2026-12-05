import { money } from '../../data/products';
import AdminTitle from '../../components/admin/AdminTitle';

export default function AdminDashboard({
    dashboard,
    lowStock,
    onProducts,
}: {
    dashboard: { total: number; transactions: number; cash: number; mpesa: number; hours: number[]; topProducts: { name: string; quantity: number }[] };
    lowStock: { id: number; name: string; stock: number }[];
    onProducts: () => void;
}) {
    const hours = dashboard.hours.map((amount, index) => ({ hour: `${String(index + 9).padStart(2, '0')}:00`, amount }));
    const max = Math.max(...hours.map((item) => item.amount), 1);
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
                <Stat label="Sales today" value={money(dashboard.total)} />
                <Stat label="Transactions" value={String(dashboard.transactions)} />
                <Stat label="Cash" value={money(dashboard.cash)} />
                <Stat label="M-Pesa" value={money(dashboard.mpesa)} />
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

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <section className="admin-card admin-stat">
            <span>{label}</span>
            <strong>{value}</strong>
        </section>
    );
}
