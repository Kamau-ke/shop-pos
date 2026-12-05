import { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';
import { money } from '../../data/products';
import AdminTitle from '../../components/admin/AdminTitle';

type ReportData = {
    rows: { name: string; sales: number; transactions: number }[];
    summary: { sales: number; transactions: number; averageSale: number };
    period: 'Today' | '7 days' | '30 days' | 'Custom';
    group: 'day' | 'product' | 'cashier';
    start: string;
    end: string;
    currentPage: number;
    lastPage: number;
    total: number;
};

export default function AdminReports({ data, onEndOfDay }: { data: ReportData | null; onEndOfDay: () => void }) {
    const [period, setPeriod] = useState<ReportData['period']>(data?.period ?? '7 days');
    const [group, setGroup] = useState<ReportData['group']>(data?.group ?? 'day');
    const [customStart, setCustomStart] = useState(data?.start ?? '');
    const [customEnd, setCustomEnd] = useState(data?.end ?? '');
    useEffect(() => {
        if (!data) return;
        setPeriod(data.period);
        setGroup(data.group);
        setCustomStart(data.start);
        setCustomEnd(data.end);
    }, [data]);
    const rows = data?.rows ?? [];
    const load = (nextPeriod = period, nextGroup = group, page = 1) => router.get('/admin/reports', {
        period: nextPeriod, group: nextGroup,
        ...(nextPeriod === 'Custom' ? { start: customStart, end: customEnd } : {}),
        page,
    }, { only: ['reportsData'], preserveState: true, preserveScroll: true });
    const exportCsv = () => {
        const params = new URLSearchParams({ period, group });
        if (period === 'Custom') {
            if (customStart) params.set('start', customStart);
            if (customEnd) params.set('end', customEnd);
        }
        window.location.assign(`/admin/reports/export?${params.toString()}`);
    };
    const max = Math.max(...rows.map(row => row.sales), 1);
    return <>
        <AdminTitle title="Reports" right={<button className="admin-outline" onClick={onEndOfDay}>End-of-day report</button>} />
        <div className="report-toolbar">
            <div className="report-button-row">
                {(['Today', '7 days', '30 days', 'Custom'] as const).map(item => <button key={item} className={`admin-outline ${period === item ? 'selected' : ''}`} onClick={() => { setPeriod(item); load(item); }}>{item}</button>)}
                {period === 'Custom' && <>
                    <input className="admin-input date-input" type="date" value={customStart} onChange={event => setCustomStart(event.target.value)} />
                    <input className="admin-input date-input" type="date" value={customEnd} onChange={event => setCustomEnd(event.target.value)} />
                    <button className="admin-outline" onClick={() => load('Custom')}>Apply</button>
                </>}
            </div>
            <div className="report-button-row">
                {([['By day', 'day'], ['By product', 'product'], ['By cashier', 'cashier']] as const).map(([label, value]) => <button key={value} className={`admin-outline ${group === value ? 'selected' : ''}`} onClick={() => { setGroup(value); load(period, value); }}>{label}</button>)}
                <button className="admin-outline" onClick={exportCsv}>Export CSV</button>
            </div>
        </div>
        {data && <div className="admin-stat-grid report-summary">
            <article className="admin-card admin-stat"><span>Sales in period</span><strong>{money(data.summary.sales)}</strong></article>
            <article className="admin-card admin-stat"><span>Completed sales</span><strong>{data.summary.transactions.toLocaleString('en-KE')}</strong></article>
            <article className="admin-card admin-stat"><span>Average sale</span><strong>{money(data.summary.averageSale)}</strong></article>
        </div>}
        <section className="admin-card report-chart">
            {rows.length ? <div className="report-bars">{rows.map((row, index) => <div className="report-bar-item" key={`${row.name}-${index}`}>
                <span>{money(row.sales)}</span><div style={{ height: `${Math.max(4, (row.sales / max) * 100)}%` }} /><small>{row.name}</small>
            </div>)}</div> : <div className="report-empty">No sales in this period</div>}
        </section>
        <section className="admin-card admin-table-card report-table">
            <table className="admin-table"><thead><tr>
                <th>{group === 'day' ? 'Day' : group === 'product' ? 'Product' : 'Cashier'}</th><th>Sales</th>
                <th>{group === 'product' ? 'Items' : 'Transactions'}</th>{group === 'day' && <th>Avg sale</th>}
            </tr></thead><tbody>{rows.map((row, index) => <tr key={`${row.name}-${index}`}>
                <td>{row.name}</td><td>{row.sales.toLocaleString('en-KE')}</td><td>{row.transactions}</td>
                {group === 'day' && <td>{row.transactions ? Math.round(row.sales / row.transactions).toLocaleString('en-KE') : 0}</td>}
            </tr>)}</tbody></table>
            {data && <div className="admin-table-pagination"><span className="admin-muted">{data.total} rows · Page {data.currentPage} of {data.lastPage}</span><div className="ops-modal-actions">
                <button className="admin-outline" disabled={data.currentPage <= 1} onClick={() => load(period, group, data.currentPage - 1)}>Previous</button>
                <button className="admin-outline" disabled={data.currentPage >= data.lastPage} onClick={() => load(period, group, data.currentPage + 1)}>Next</button>
            </div></div>}
        </section>
    </>;
}
