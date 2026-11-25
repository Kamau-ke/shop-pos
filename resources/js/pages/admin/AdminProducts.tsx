import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Product } from '../../types/types';
import AdminTitle from '../../components/admin/AdminTitle';
import { categories } from '../../data/products';
import { canAccess } from '../../lib/permissions';

export default function AdminProducts({
    products,
    onSave,
    notify,
    initialAdding = false,
}: {
    products: Product[];
    onSave: (products: Product[]) => void;
    notify: (message: string) => void;
    initialAdding?: boolean;
}) {
    const [query, setQuery] = useState('');
    const [receiveId, setReceiveId] = useState<number | ''>('');
    const [quantity, setQuantity] = useState('');
    const [buyingPrice, setBuyingPrice] = useState('');
    const [supplier, setSupplier] = useState('');
    const [adding, setAdding] = useState(initialAdding);
    const { flash, auth } = usePage<{ flash?: { createdProduct?: Product }; auth?: { isAdmin?: boolean; permissions?: string[] } }>().props;
    const canCreate = canAccess(auth, 'products.create');
    const canEdit = canAccess(auth, 'products.edit');
    const canViewStock = canAccess(auth, 'stock.view');
    const canReceive = canAccess(auth, 'stock.receive');
    const canAdjust = canAccess(auth, 'stock.adjust');
    const [supplierOptions] = useState<{ name: string }[]>(() => { try { return JSON.parse(localStorage.getItem('pos-suppliers') || '[]') as { name: string }[]; } catch { return []; } });
    const [newProduct, setNewProduct] = useState({
        name: '',
        price: '',
        stock: '0',
        barcode: '',
        category: 'Snacks',
        supplier: '',
        buyingPrice: '',
        reorderLevel: '5',
        vatCategory: 'standard',
        trackExpiry: false,
        expiryDate: '',
    });
    const visible = products.filter((product) =>
        `${product.name} ${product.barcode ?? ''} ${product.sku ?? ''}`
            .toLowerCase()
            .includes(query.toLowerCase()),
    );
    const receive = (event: FormEvent) => {
        event.preventDefault();
        const amount = Number(quantity);
        if (!receiveId || amount <= 0) {
            notify('Choose a product and enter a quantity');
            return;
        }
        onSave(
            products.map((product) =>
                product.id === receiveId
                    ? {
                          ...product,
                          stock: product.stock + amount,
                          ...(buyingPrice
                              ? { buyingPrice: Number(buyingPrice) }
                              : {}),
                      }
                    : product,
            ),
        );
        setQuantity('');
        setBuyingPrice('');
        setSupplier('');
        notify('Stock received');
    };
    const add = (event: FormEvent) => {
        event.preventDefault();
        if (!newProduct.name.trim() || Number(newProduct.price) <= 0) return;
        router.post('/products', {
            name: newProduct.name.trim(),
            barcode: newProduct.barcode.trim() || null,
            category_name: newProduct.category,
            supplier_name: newProduct.supplier || null,
            buying_price: Number(newProduct.buyingPrice) || 0,
            selling_price: Number(newProduct.price),
            stock: Number(newProduct.stock) || 0,
            reorder_level: Number(newProduct.reorderLevel) || 0,
            vat_category: newProduct.vatCategory === 'zero-rated' ? 'zero' : newProduct.vatCategory,
            track_expiry: newProduct.trackExpiry,
            expiry_date: newProduct.expiryDate || null,
        }, {
            preserveScroll: true,
            onSuccess: (page) => {
                const created = (page.props.flash as { createdProduct?: Product } | undefined)?.createdProduct;
                if (!created) {
                    notify('Product was saved, but the updated product list did not load. Refresh to see it.');
                    return;
                }
                onSave([...products.filter((product) => product.id !== created.id), created]);
                setAdding(false);
                setNewProduct({ name: '', price: '', stock: '0', barcode: '', category: 'Snacks', supplier: '', buyingPrice: '', reorderLevel: '5', vatCategory: 'standard', trackExpiry: false, expiryDate: '' });
                notify('Product added');
            },
            onError: (errors) => notify(Object.values(errors)[0] || 'Could not save the product.'),
        });
    };
    const edit = (product: Product) => {
        const name = window.prompt('Product name', product.name);
        if (name === null) return;
        const price = window.prompt(
            'Selling price (KES)',
            String(product.sellingPrice),
        );
        if (price === null) return;
        const nextName = name.trim() || product.name;
        const nextPrice = Number(price);
        onSave(
            products.map((item) =>
                item.id === product.id
                    ? {
                          ...item,
                          name: nextName,
                          sellingPrice:
                              nextPrice > 0 ? nextPrice : item.sellingPrice,
                      }
                    : item,
            ),
        );
    };
    return (
        <>
            <AdminTitle
                title="Products and stock"
                right={canCreate ? (
                    <div className="admin-title-actions">
                        <label className="admin-outline file-button">
                            Import CSV
                            <input
                                type="file"
                                accept=".csv,text/csv"
                                onChange={(event) => {
                                    const file = event.target.files?.[0];
                                    if (!file) return;
                                    void file.text().then((csv) => {
                                        const rows = csv
                                            .trim()
                                            .split(/\r?\n/)
                                            .slice(1);
                                        const imported = rows
                                            .map((line, index) => {
                                                const [
                                                    name,
                                                    price,
                                                    stock,
                                                    barcode,
                                                ] = line
                                                    .split(',')
                                                    .map((value) =>
                                                        value.trim(),
                                                    );
                                                return {
                                                    id:
                                                        Math.max(
                                                            0,
                                                            ...products.map(
                                                                (product) =>
                                                                    product.id,
                                                            ),
                                                        ) +
                                                        index +
                                                        1,
                                                    shopId: 1,
                                                    categoryId: null,
                                                    name,
                                                    sellingPrice: Number(price),
                                                    stock: Number(stock),
                                                    buyingPrice: 0,
                                                    reorderLevel: 5,
                                                    barcode,
                                                    active: true,
                                                } as Product;
                                            })
                                            .filter(
                                                (product) =>
                                                    product.name &&
                                                    product.sellingPrice > 0,
                                            );
                                        onSave([...products, ...imported]);
                                        notify(
                                            `Imported ${imported.length} products`,
                                        );
                                    });
                                    event.target.value = '';
                                }}
                            />
                        </label>
                        <button
                            className="admin-primary"
                            onClick={() => setAdding(true)}
                        >
                            Add product
                        </button>
                    </div>
                ) : undefined}
            />
            <div className="admin-products-layout">
                <section>
                    <input
                        className="admin-input product-search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search name or barcode"
                    />
                    <div className="admin-card admin-table-card">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>Product</th>
                                    <th>Price</th>
                                    {canViewStock && <th>Stock</th>}
                                    {canEdit && <th>Action</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {visible.map((product) => (
                                    <tr key={product.id}>
                                        <td>{product.name}</td>
                                        <td>{product.sellingPrice}</td>
                                        {canViewStock && <td>
                                            {product.stock <=
                                            product.reorderLevel ? (
                                                <span className="low-stock-tag">
                                                    {product.stock} (low)
                                                </span>
                                            ) : (
                                                product.stock
                                            )}
                                        </td>}
                                        <td>
                                            {canEdit && <button
                                                className="admin-link"
                                                onClick={() => edit(product)}
                                            >
                                                Edit
                                            </button>}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
                {canReceive && <form className="admin-card admin-form" onSubmit={receive}>
                    <h2>Receive stock</h2>
                    <label>
                        Product
                        <select
                            className="admin-input"
                            value={receiveId}
                            onChange={(event) =>
                                setReceiveId(
                                    event.target.value
                                        ? Number(event.target.value)
                                        : '',
                                )
                            }
                        >
                            <option value="">Search or scan</option>
                            {products.map((product) => (
                                <option key={product.id} value={product.id}>
                                    {product.name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label>
                        Quantity received
                        <input
                            className="admin-input"
                            type="number"
                            min="1"
                            value={quantity}
                            onChange={(event) =>
                                setQuantity(event.target.value)
                            }
                            placeholder="0"
                        />
                    </label>
                    <label>
                        Buying price (optional)
                        <input
                            className="admin-input"
                            type="number"
                            min="0"
                            value={buyingPrice}
                            onChange={(event) =>
                                setBuyingPrice(event.target.value)
                            }
                            placeholder="KES"
                        />
                    </label>
                    <label>
                        Supplier (optional)
                        <input
                            className="admin-input"
                            value={supplier}
                            onChange={(event) =>
                                setSupplier(event.target.value)
                            }
                        />
                    </label>
                    <button className="admin-primary full">Add to stock</button>
                    {canAdjust && <button
                        type="button"
                        className="admin-link stock-adjust-link"
                        onClick={() => {
                            if (!receiveId) {
                                notify('Choose a product first');
                                return;
                            }
                            const amount = Number(
                                window.prompt(
                                    'Adjustment quantity (use a minus sign to reduce stock)',
                                    '0',
                                ),
                            );
                            if (!amount) return;
                            onSave(
                                products.map((product) =>
                                    product.id === receiveId
                                        ? {
                                              ...product,
                                              stock: Math.max(
                                                  0,
                                                  product.stock + amount,
                                              ),
                                          }
                                        : product,
                                ),
                            );
                            notify('Stock adjusted');
                        }}
                    >
                        Stock adjustment (damage, loss)
                    </button>}
                </form>}
            </div>
            {adding && (
                <div className="admin-overlay">
                    <form className="admin-card admin-modal" onSubmit={add}>
                        <button
                            type="button"
                            className="admin-modal-close"
                            onClick={() => setAdding(false)}
                        >
                            <X size={18} />
                        </button>
                        <h2>Add product</h2>
                        <div className="ops-add-product-grid">
                            <label>Name<input className="admin-input" value={newProduct.name} onChange={event => setNewProduct({ ...newProduct, name: event.target.value })} required /></label>
                            <label>Barcode (scan)<input className="admin-input" value={newProduct.barcode} onChange={event => setNewProduct({ ...newProduct, barcode: event.target.value })} /></label>
                            <label>Category<select className="admin-input" value={newProduct.category} onChange={event => setNewProduct({ ...newProduct, category: event.target.value })}>{categories.filter(item => item !== 'All').map(item => <option key={item}>{item}</option>)}</select></label>
                            <label>Supplier<select className="admin-input" value={newProduct.supplier} onChange={event => setNewProduct({ ...newProduct, supplier: event.target.value })}><option value="">Choose supplier</option>{supplierOptions.map(option => <option key={option.name}>{option.name}</option>)}</select></label>
                            <div className="ops-form-section-title">Pricing and tax</div>
                            <label>Buying price (KES)<input className="admin-input" type="number" min="0" value={newProduct.buyingPrice} onChange={event => setNewProduct({ ...newProduct, buyingPrice: event.target.value })} /></label>
                            <label>Selling price (KES)<input className="admin-input" type="number" min="1" value={newProduct.price} onChange={event => setNewProduct({ ...newProduct, price: event.target.value })} required /></label>
                            <p className="ops-margin-preview">Margin: KES {Math.max(0, Number(newProduct.price || 0) - Number(newProduct.buyingPrice || 0)).toLocaleString('en-KE')} ({Number(newProduct.price) > 0 ? Math.round(Math.max(0, Number(newProduct.price) - Number(newProduct.buyingPrice || 0)) / Number(newProduct.price) * 100) : 0}%)</p>
                            <label>VAT category<select className="admin-input" value={newProduct.vatCategory} onChange={event => setNewProduct({ ...newProduct, vatCategory: event.target.value })}><option value="standard">Standard 16%</option><option value="zero-rated">Zero-rated</option><option value="exempt">Exempt</option></select></label>
                            <label>Opening stock<input className="admin-input" type="number" min="0" value={newProduct.stock} onChange={event => setNewProduct({ ...newProduct, stock: event.target.value })} /></label>
                            <label>Reorder level<input className="admin-input" type="number" min="0" value={newProduct.reorderLevel} onChange={event => setNewProduct({ ...newProduct, reorderLevel: event.target.value })} /></label>
                            <label className="ops-check"><input type="checkbox" checked={newProduct.trackExpiry} onChange={event => setNewProduct({ ...newProduct, trackExpiry: event.target.checked })} />Track expiry dates</label>
                            {newProduct.trackExpiry && <label>Expiry date<input className="admin-input" type="date" min={new Date().toISOString().slice(0, 10)} required={Number(newProduct.stock) > 0} value={newProduct.expiryDate} onChange={event => setNewProduct({ ...newProduct, expiryDate: event.target.value })} /></label>}
                        </div>
                        <div className="ops-modal-actions"><button type="button" className="admin-outline" onClick={() => setAdding(false)}>Cancel</button><button className="admin-primary">Save product</button></div>
                    </form>
                </div>
            )}
        </>
    );
}
