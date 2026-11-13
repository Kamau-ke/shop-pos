import { useState } from 'react';
import type { Sale } from '../../types/types';
import AdminTitle from '../../components/admin/AdminTitle';

export default function AdminEndOfDay({
    sales,
    onBack,
}: {
    sales: Sale[];
    onBack: () => void;
}) {
    const opening = 2000;
    const [counted, setCounted] = useState(() =>
        String(
            opening +
                sales
                    .filter((sale) => sale.status === 'completed')
                    .flatMap((sale) => sale.payments)
                    .filter((payment) => payment.method === 'cash')
                    .reduce((sum, payment) => sum + payment.amount, 0),
        ),
    );
    const [closed, setClosed] = useState(false);
    const completed = sales.filter((sale) => sale.status === 'completed');
    const byMethod = { cash: 0, mpesa: 0, card: 0, credit: 0 };
    completed.forEach((sale) =>
        sale.payments.forEach((payment) => {
            byMethod[payment.method] += payment.amount;
        }),
    );
    const expected = opening + byMethod.cash;
    const difference = Number(counted) - expected;
    const total = Object.values(byMethod).reduce(
        (sum, amount) => sum + amount,
        0,
    );
    return (
        <>
            <AdminTitle
                title="End-of-day report"
                right={
                    <span className="admin-muted">
                        {new Date().toLocaleDateString('en-KE')} · Cashier:
                        [NAME]
                    </span>
                }
            />
            <div className="eod-grid">
                <section className="admin-card">
                    <h2>Cash drawer</h2>
                    <div className="admin-data-row">
                        <span>Opening cash</span>
                        <strong>{opening.toLocaleString('en-KE')}</strong>
                    </div>
                    <div className="admin-data-row">
                        <span>Cash sales</span>
                        <strong>{byMethod.cash.toLocaleString('en-KE')}</strong>
                    </div>
                    <div className="admin-data-row">
                        <span>Expected cash</span>
                        <strong>{expected.toLocaleString('en-KE')}</strong>
                    </div>
                    <label className="eod-label">
                        Counted cash
                        <input
                            className="admin-input"
                            type="number"
                            min="0"
                            value={counted}
                            onChange={(event) => setCounted(event.target.value)}
                        />
                    </label>
                    <div className="admin-data-row eod-difference">
                        <span>Difference</span>
                        <strong className={difference < 0 ? 'negative' : ''}>
                            {difference.toLocaleString('en-KE')}
                        </strong>
                    </div>
                </section>
                <section className="admin-card">
                    <h2>Totals by payment method</h2>
                    {(
                        [
                            ['Cash', byMethod.cash],
                            ['M-Pesa', byMethod.mpesa],
                            ['Card', byMethod.card],
                            ['Credit (tab)', byMethod.credit],
                        ] as const
                    ).map(([label, value]) => (
                        <div className="admin-data-row" key={label}>
                            <span>{label}</span>
                            <strong>{value.toLocaleString('en-KE')}</strong>
                        </div>
                    ))}
                    <div className="admin-data-row eod-total">
                        <span>Total sales</span>
                        <strong>{total.toLocaleString('en-KE')}</strong>
                    </div>
                </section>
            </div>
            <div className="admin-actions">
                <button
                    className="admin-outline"
                    onClick={() => window.print()}
                >
                    Print summary
                </button>
                <button
                    className="admin-primary"
                    disabled={closed}
                    onClick={() => setClosed(true)}
                >
                    {closed ? 'Day closed' : 'Close day'}
                </button>
                <button className="admin-link" onClick={onBack}>
                    Back to reports
                </button>
            </div>
            {closed && (
                <p className="admin-success">
                    Day closed. The closing cash count has been recorded.
                </p>
            )}
        </>
    );
}
