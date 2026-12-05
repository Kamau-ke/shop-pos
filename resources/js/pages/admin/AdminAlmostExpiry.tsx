import { router } from '@inertiajs/react';
import AdminTitle from '../../components/admin/AdminTitle';

type ExpiryLot = { id: number; productName: string; sku: string | null; expiryDate: string | null; quantityRemaining: number; daysRemaining: number };
type Pagination = { currentPage: number; lastPage: number; total: number };

export default function AdminAlmostExpiry({ lots, pagination, order }: { lots: ExpiryLot[]; pagination?: Pagination; order: 'shortest' | 'longest' }) {
    const update = (nextOrder: 'shortest' | 'longest', page = 1) => router.get('/admin/almost-expiry', { expiry_order: nextOrder, page }, {
        only: ['expiryLots', 'expiryPagination', 'expiryOrder'],
        preserveState: true,
        preserveScroll: true,
    });

    return <>
        <AdminTitle title="Almost expiry" />
        <section className="admin-card admin-table-card">
            <div className="expiry-page-toolbar"><p className="admin-muted">Stock batches with expiry dates in the next 30 days.</p><div className="expiry-sort-control"><span>Show</span><select className="admin-input" value={order} onChange={event => update(event.target.value as 'shortest' | 'longest')}><option value="shortest">Shortest time remaining</option><option value="longest">Longest time remaining</option></select></div></div>
            {lots.length > 0 ? <table className="admin-table">
                <thead><tr><th>Product</th><th>Expiry date</th><th>Time remaining</th><th>Batch stock</th></tr></thead>
                <tbody>{lots.map(lot => <tr key={lot.id}>
                    <td><strong>{lot.productName}</strong><br /><small>{lot.sku || 'No product code'}</small></td>
                    <td>{lot.expiryDate ? new Date(`${lot.expiryDate}T00:00:00`).toLocaleDateString('en-KE') : '—'}</td>
                    <td>{lot.daysRemaining === 0 ? 'Expires today' : `${lot.daysRemaining} days`}</td>
                    <td>{lot.quantityRemaining}</td>
                </tr>)}</tbody>
            </table> : <p className="admin-muted">No stocked batches are approaching expiry.</p>}
            {pagination && <div className="admin-table-pagination">
                <span className="admin-muted">{pagination.total} batches · Page {pagination.currentPage} of {pagination.lastPage}</span>
                <div className="ops-modal-actions">
                    <button className="admin-outline" disabled={pagination.currentPage <= 1} onClick={() => update(order, pagination.currentPage - 1)}>Previous</button>
                    <button className="admin-outline" disabled={pagination.currentPage >= pagination.lastPage} onClick={() => update(order, pagination.currentPage + 1)}>Next</button>
                </div>
            </div>}
        </section>
    </>;
}
