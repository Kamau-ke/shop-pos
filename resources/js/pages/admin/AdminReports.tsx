import { useState } from 'react';
import type { Sale } from '../../types/types';
import { money } from '../../data/products';
import AdminTitle from '../../components/admin/AdminTitle';

export default function AdminReports({
    sales,
    onEndOfDay,
}: {
    sales: Sale[];
    onEndOfDay: () => void;
}) {
    const [period, setPeriod] = useState<
        'Today' | '7 days' | '30 days' | 'Custom'
    >('7 days');
    const [group, setGroup] = useState<'By day' | 'By product' | 'By cashier'>(
        'By day',
    );
    const [customStart, setCustomStart] = useState('');
    const [customEnd, setCustomEnd] = useState('');
    const days =
        period === 'Today'
            ? 1
            : period === '30 days'
              ? 30
              : period === 'Custom'
                ? 36500
                : 7;
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    from.setDate(from.getDate() - days + 1);
    const filtered = sales
        .filter((sale) => {
            const date = new Date(sale.createdAt);
            if (
                period === 'Custom' &&
                customStart &&
                date < new Date(`${customStart}T00:00:00`)
            )
                return false;
            if (
                period === 'Custom' &&
                customEnd &&
                date >= new Date(`${customEnd}T23:59:59`)
            )
                return false;
            return period === 'Custom' ? true : date >= from;
        })
        .filter((sale) => sale.status === 'completed');
    const rows = new Map<string, { sales: number; transactions: number }>();
    filtered.forEach((sale) => {
        if (group === 'By product')
            sale.items.forEach((item) => {
                const current = rows.get(item.name) ?? {
                    sales: 0,
                    transactions: 0,
                };
                current.sales += item.lineTotal;
                current.transactions += item.quantity;
                rows.set(item.name, current);
            });
        else {
            const key =
                group === 'By cashier'
                    ? `Cashier ${sale.cashierId}`
                    : new Date(sale.createdAt).toLocaleDateString('en-KE');
            const current = rows.get(key) ?? { sales: 0, transactions: 0 };
            current.sales += sale.total;
            current.transactions += 1;
            rows.set(key, current);
        }
    });
    const exportCsv = () => {
        const heading =
            group === 'By product'
                ? 'Product,Sales,Items'
                : `${group === 'By day' ? 'Day' : 'Cashier'},Sales,Transactions`;
        const body = [...rows.entries()]
            .map(
                ([name, values]) =>
                    `"${name.replaceAll('"', '""')}",${values.sales},${values.transactions}`,
            )
            .join('\n');
        const blob = new Blob([`${heading}\n${body}`], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = 'soko-sales-report.csv';
        anchor.click();
        URL.revokeObjectURL(url);
    };
    const max = Math.max(...[...rows.values()].map((row) => row.sales), 1);
    return (
        <>
            <AdminTitle
                title="Reports"
                right={
                    <button className="admin-outline" onClick={onEndOfDay}>
                        End-of-day report
                    </button>
                }
            />
            <div className="report-toolbar">
                <div className="report-button-row">
                    {(['Today', '7 days', '30 days', 'Custom'] as const).map(
                        (item) => (
                            <button
                                key={item}
                                className={`admin-outline ${period === item ? 'selected' : ''}`}
                                onClick={() => setPeriod(item)}
                            >
                                {item}
                            </button>
                        ),
                    )}
                    {period === 'Custom' && (
                        <>
                            <input
                                className="admin-input date-input"
                                type="date"
                                value={customStart}
                                onChange={(event) =>
                                    setCustomStart(event.target.value)
                                }
                            />
                            <input
                                className="admin-input date-input"
                                type="date"
                                value={customEnd}
                                onChange={(event) =>
                                    setCustomEnd(event.target.value)
                                }
                            />
                        </>
                    )}
                </div>
                <div className="report-button-row">
                    {(['By day', 'By product', 'By cashier'] as const).map(
                        (item) => (
                            <button
                                key={item}
                                className={`admin-outline ${group === item ? 'selected' : ''}`}
                                onClick={() => setGroup(item)}
                            >
                                {item}
                            </button>
                        ),
                    )}
                    <button className="admin-outline" onClick={exportCsv}>
                        Export CSV
                    </button>
                </div>
            </div>
            <section className="admin-card report-chart">
                {rows.size ? (
                    <div className="report-bars">
                        {[...rows.entries()].map(([name, row]) => (
                            <div className="report-bar-item" key={name}>
                                <span>{money(row.sales)}</span>
                                <div
                                    style={{
                                        height: `${Math.max(4, (row.sales / max) * 100)}%`,
                                    }}
                                />
                                <small>{name}</small>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="report-empty">No sales in this period</div>
                )}
            </section>
            <section className="admin-card admin-table-card report-table">
                <table className="admin-table">
                    <thead>
                        <tr>
                            <th>
                                {group === 'By day'
                                    ? 'Day'
                                    : group === 'By product'
                                      ? 'Product'
                                      : 'Cashier'}
                            </th>
                            <th>Sales</th>
                            <th>
                                {group === 'By product'
                                    ? 'Items'
                                    : 'Transactions'}
                            </th>
                            {group === 'By day' && <th>Avg sale</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {[...rows.entries()].map(([name, row]) => (
                            <tr key={name}>
                                <td>{name}</td>
                                <td>{row.sales.toLocaleString('en-KE')}</td>
                                <td>{row.transactions}</td>
                                {group === 'By day' && (
                                    <td>
                                        {row.transactions
                                            ? Math.round(
                                                  row.sales / row.transactions,
                                              ).toLocaleString('en-KE')
                                            : 0}
                                    </td>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </section>
        </>
    );
}
