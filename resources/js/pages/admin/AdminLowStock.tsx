import { router } from '@inertiajs/react';
import type { Product } from '../../types/types';
import AdminTitle from '../../components/admin/AdminTitle';

type Pagination = { currentPage: number; lastPage: number; total: number };

export default function AdminLowStock({ products, pagination }: { products: Product[]; pagination?: Pagination }) {
    const lowStock = products.filter(product => product.active && product.stock <= product.reorderLevel);
    return <>
        <AdminTitle title="Low on stock" />
        <section className="admin-card admin-table-card">
            <p className="admin-muted">Products with stock at or below their reorder level.</p>
            {lowStock.length > 0 ? <table className="admin-table">
                <thead><tr><th>Product</th><th>Category</th><th>Stock left</th><th>Reorder level</th><th>Status</th></tr></thead>
                <tbody>{lowStock.map(product => <tr key={product.id}>
                    <td><strong>{product.name}</strong><br /><small>{product.sku || product.barcode || 'No product code'}</small></td>
                    <td>{product.categoryName || '—'}</td>
                    <td><strong>{product.stock}</strong></td>
                    <td>{product.reorderLevel}</td>
                    <td>{product.stock === 0 ? 'Out of stock' : 'Reorder soon'}</td>
                </tr>)}</tbody>
            </table> : <p className="admin-muted">All active products are above their reorder levels.</p>}
            {pagination && <div className="admin-table-pagination">
                <span className="admin-muted">{pagination.total} products · Page {pagination.currentPage} of {pagination.lastPage}</span>
                <div className="ops-modal-actions">
                    <button className="admin-outline" disabled={pagination.currentPage <= 1} onClick={() => router.get('/admin/low-stock', { page: pagination.currentPage - 1 }, { only: ['initialProducts', 'productsPagination'], preserveState: true, preserveScroll: true })}>Previous</button>
                    <button className="admin-outline" disabled={pagination.currentPage >= pagination.lastPage} onClick={() => router.get('/admin/low-stock', { page: pagination.currentPage + 1 }, { only: ['initialProducts', 'productsPagination'], preserveState: true, preserveScroll: true })}>Next</button>
                </div>
            </div>}
        </section>
    </>;
}
