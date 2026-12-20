type ProductRow = {
    id: number;
    name: string;
    unit_type?: string;
    unit_quantity?: number | string;
    sku: string | null;
    barcode: string | null;
    selling_price: string | number;
    stock: number | null;
    reorder_level: number;
    active: boolean;
    category?: { name: string } | null;
    supplier?: { name: string } | null;
};

type Page<T> = { data: T[]; current_page: number; last_page: number; total: number };

export default function ProductCatalogPage({ products }: { products: Page<ProductRow> }) {
    return (
        <main className="admin-page">
            <header className="admin-page-header">
                <div><p className="eyebrow">CATALOG</p><h1>Products</h1></div>
                <a className="secondary" href="/admin/dashboard">Back to admin dashboard</a>
            </header>
            <section className="admin-card admin-table-card">
                <table className="admin-table">
                    <thead><tr><th>Product</th><th>Category</th><th>Supplier</th><th>Price</th><th>Stock</th><th>Status</th></tr></thead>
                    <tbody>{products.data.map((product) => <tr key={product.id}>
                        <td><strong>{product.name}</strong><br/><small>{product.sku || product.barcode || 'No code'}</small></td>
                        <td>{product.category?.name || '—'}</td><td>{product.supplier?.name || '—'}</td>
                        <td>{Number(product.selling_price).toLocaleString('en-KE')}</td>
                        <td>{product.stock ?? 0} products <small>({product.unit_quantity ?? 1} {product.unit_type ?? 'piece'} each · reorder at {product.reorder_level})</small></td>
                        <td>{product.active ? 'Active' : 'Inactive'}</td>
                    </tr>)}</tbody>
                </table>
                {products.data.length === 0 && <p className="admin-muted">No products have been added.</p>}
                <p className="admin-muted">{products.total} products · page {products.current_page} of {products.last_page}</p>
            </section>
        </main>
    );
}
