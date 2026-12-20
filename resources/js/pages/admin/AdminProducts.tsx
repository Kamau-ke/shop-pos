import { router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ScanBarcode, X } from 'lucide-react';
import type { Product } from '../../types/types';
import AdminTitle from '../../components/admin/AdminTitle';
import { CameraScanner } from '../../components/ProductPanel';
import { categories as defaultCategories } from '../../data/products';
import { canAccess } from '../../lib/permissions';

const generateSku = () => `SKU-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
const localToday = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };
type ProductEditForm = {
    id: number; name: string; unitType: string; unitQuantity: string; sku: string;
    barcode: string; category: string; supplier: string; buyingPrice: string;
    price: string; reorderLevel: string; vatCategory: string; trackExpiry: boolean;
};

export default function AdminProducts({
    products,
    pagination,
    onSave,
    notify,
    initialAdding = false,
    supplierOptions: availableSuppliers = [],
    productCategories = [],
}: {
    products: Product[];
    pagination?: { currentPage: number; lastPage: number; total: number; search: string };
    onSave: (products: Product[]) => void;
    notify: (message: string) => void;
    initialAdding?: boolean;
    supplierOptions?: { name: string }[];
    productCategories?: { id: number; name: string }[];
}) {
    const [query, setQuery] = useState(pagination?.search ?? '');
    const [receiveId, setReceiveId] = useState<number | ''>('');
    const [quantity, setQuantity] = useState('');
    const [buyingPrice, setBuyingPrice] = useState('');
    const [supplier, setSupplier] = useState('');
    const [adding, setAdding] = useState(initialAdding);
    const [scanningBarcode, setScanningBarcode] = useState(false);
    const [editingProduct, setEditingProduct] = useState<ProductEditForm | null>(null);
    const [categoryFormOpen, setCategoryFormOpen] = useState(false);
    const [categoryName, setCategoryName] = useState('');
    const [addedCategories, setAddedCategories] = useState<string[]>([]);
    const { flash, auth } = usePage<{ flash?: { createdProduct?: Product; updatedProduct?: Product; createdCategory?: { id: number; name: string } }; auth?: { isAdmin?: boolean; user?: { role?: string }; permissions?: string[] } }>().props;
    const canViewCosts = auth?.isAdmin === true || auth?.user?.role?.toLowerCase() !== 'cashier';
    const canCreate = canAccess(auth, 'products.create');
    const canEdit = canAccess(auth, 'products.edit');
    const canViewStock = canAccess(auth, 'stock.view');
    const canReceive = canAccess(auth, 'stock.receive');
    const canAdjust = canAccess(auth, 'stock.adjust');
    const [storedSupplierOptions] = useState<{ name: string }[]>(() => { try { return JSON.parse(localStorage.getItem('pos-suppliers') || '[]') as { name: string }[]; } catch { return []; } });
    const supplierOptions = [...new Map([...storedSupplierOptions, ...availableSuppliers].map(option => [option.name, option])).values()];
    const categoryOptions = [...new Set([...defaultCategories.filter(item => item !== 'All'), ...productCategories.map(item => item.name), ...addedCategories])];
    const [newProduct, setNewProduct] = useState({
        name: '',
        unitType: 'piece',
        unitQuantity: '1',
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
        sku: generateSku(),
    });
    const visible = pagination ? products : products.filter((product) =>
        `${product.name} ${product.barcode ?? ''} ${product.sku ?? ''}`
            .toLowerCase()
            .includes(query.toLowerCase()),
    );
    useEffect(() => {
        if (pagination && query !== pagination.search) {
            const timer = window.setTimeout(() => {
                router.get('/admin/products', { search: query, page: 1 }, {
                    only: ['initialProducts', 'productsPagination'],
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                });
            }, 250);
            return () => window.clearTimeout(timer);
        }
        return undefined;
    }, [query, pagination?.search]);

    useEffect(() => {
        if (pagination && query !== pagination.search) setQuery(pagination.search);
    }, [pagination?.search]);

    const changePage = (page: number) => {
        if (!pagination) return;
        router.get('/admin/products', { search: query, page }, {
            only: ['initialProducts', 'productsPagination'],
            preserveState: true,
            preserveScroll: true,
        });
    };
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
            unit_type: newProduct.unitType,
            unit_quantity: Number(newProduct.unitQuantity),
            sku: newProduct.sku.trim(),
            barcode: newProduct.barcode.trim() || null,
            category_name: newProduct.category,
            supplier_name: newProduct.supplier || null,
            ...(canViewCosts ? { buying_price: Number(newProduct.buyingPrice) || 0 } : {}),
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
                setNewProduct({ name: '', unitType: 'piece', unitQuantity: '1', sku: generateSku(), price: '', stock: '0', barcode: '', category: 'Snacks', supplier: '', buyingPrice: '', reorderLevel: '5', vatCategory: 'standard', trackExpiry: false, expiryDate: '' });
                notify('Product added');
            },
            onError: (errors) => notify(Object.values(errors)[0] || 'Could not save the product.'),
        });
    };
    const edit = (product: Product) => setEditingProduct({
        id: product.id,
        name: product.name,
        unitType: product.unitType ?? 'piece',
        unitQuantity: String(product.unitQuantity ?? 1),
        sku: product.sku ?? '',
        barcode: product.barcode ?? '',
        category: product.categoryName ?? ({ 1: 'Drinks', 2: 'Bakery', 3: 'Snacks', 4: 'Household' } as Record<number, string>)[product.categoryId ?? 0] ?? 'Snacks',
        supplier: product.supplier ?? '',
        buyingPrice: String(product.buyingPrice ?? ''),
        price: String(product.sellingPrice),
        reorderLevel: String(product.reorderLevel),
        vatCategory: product.vatCategory ?? 'standard',
        trackExpiry: product.trackExpiry ?? false,
    });
    const saveEdit = (event: FormEvent) => {
        event.preventDefault();
        if (!editingProduct) return;
        const { id, ...form } = editingProduct;
        const previousProducts = products;
        const optimisticProduct = products.map(product => product.id === id ? {
            ...product,
            name: form.name.trim(),
            unitType: form.unitType,
            unitQuantity: Number(form.unitQuantity),
            sku: form.sku.trim() || undefined,
            barcode: form.barcode.trim() || undefined,
            sellingPrice: Number(form.price),
            reorderLevel: Number(form.reorderLevel) || 0,
            vatCategory: form.vatCategory === 'zero-rated' || form.vatCategory === 'exempt' ? form.vatCategory : 'standard',
        } : product);
        onSave(optimisticProduct);
        router.put(`/products/${id}`, {
            name: form.name.trim(),
            unit_type: form.unitType,
            unit_quantity: Number(form.unitQuantity),
            sku: form.sku.trim() || null,
            barcode: form.barcode.trim() || null,
            category_name: form.category,
            supplier_name: form.supplier || null,
            ...(canViewCosts ? { buying_price: Number(form.buyingPrice) || 0 } : {}),
            selling_price: Number(form.price),
            reorder_level: Number(form.reorderLevel) || 0,
            vat_category: form.vatCategory === 'zero-rated' ? 'zero' : form.vatCategory,
        }, {
            only: ['initialProducts', 'productsPagination', 'flash'],
            preserveState: true,
            preserveScroll: true,
            onSuccess: (page) => {
                const updated = (page.props.flash as { updatedProduct?: Product } | undefined)?.updatedProduct;
                if (updated) onSave(previousProducts.map(item => item.id === id ? updated : item));
                setEditingProduct(null);
                notify(updated ? 'Product updated' : 'Product saved. Refresh to see the latest product details.');
            },
            onError: (errors) => { onSave(previousProducts); notify(Object.values(errors)[0] || 'Could not update the product.'); },
        });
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
                                            .map((line) => {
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
                                                return { name, selling_price: Number(price), stock: Number(stock) || 0, barcode: barcode || null };
                                            })
                                            .filter(
                                                (product) => product.name && product.selling_price >= 0,
                                            );
                                        router.post('/products/import', { products: imported }, {
                                            preserveScroll: true,
                                            onSuccess: (page) => {
                                                const count = (page.props.flash as { importedProductCount?: number } | undefined)?.importedProductCount ?? imported.length;
                                                notify(`Imported ${count} products`);
                                            },
                                            onError: (errors) => notify(Object.values(errors)[0] || 'Could not import products.'),
                                        });
                                    });
                                    event.target.value = '';
                                }}
                            />
                        </label>
                        <button
                                className="admin-outline"
                                onClick={() => setCategoryFormOpen(true)}
                            >
                                Add category
                            </button>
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
                                                    {product.stock} products (low)
                                                </span>
                                            ) : (
                                                <>{product.stock} products · {product.unitQuantity ?? 1} {product.unitType ?? 'piece'} each</>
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
                    {pagination && <div className="admin-table-pagination">
                        <span className="admin-muted">{pagination.total} products · Page {pagination.currentPage} of {pagination.lastPage}</span>
                        <div className="ops-modal-actions">
                            <button type="button" className="admin-outline" disabled={pagination.currentPage <= 1} onClick={() => changePage(pagination.currentPage - 1)}>Previous</button>
                            <button type="button" className="admin-outline" disabled={pagination.currentPage >= pagination.lastPage} onClick={() => changePage(pagination.currentPage + 1)}>Next</button>
                        </div>
                    </div>}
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
                    {canViewCosts && <label>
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
                    </label>}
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
            {categoryFormOpen && (
                <div className="admin-overlay admin-product-overlay">
                    <form className="admin-card admin-modal admin-product-modal" onSubmit={(event) => {
                        event.preventDefault();
                        router.post('/categories', { name: categoryName.trim() }, {
                            preserveScroll: true,
                            onSuccess: (page) => {
                                const created = (page.props.flash as { createdCategory?: { id: number; name: string } } | undefined)?.createdCategory;
                                if (created) {
                                    setAddedCategories(current => [...new Set([...current, created.name])]);
                                    setNewProduct(current => ({ ...current, category: created.name }));
                                    setEditingProduct(current => current ? { ...current, category: created.name } : current);
                                    setCategoryFormOpen(false);
                                    setCategoryName('');
                                    notify('Category added');
                                } else {
                                    notify('Category was saved, but the updated list did not load. Refresh to see it.');
                                }
                            },
                            onError: (errors) => notify(Object.values(errors)[0] || 'Could not add the category.'),
                        });
                    }}>
                        <button type="button" className="admin-modal-close" onClick={() => setCategoryFormOpen(false)} aria-label="Close add category form"><X size={18} /></button>
                        <h2>Add category</h2>
                        <label>Category name<input className="admin-input" value={categoryName} onChange={event => setCategoryName(event.target.value)} maxLength={255} required autoFocus /></label>
                        <div className="ops-modal-actions"><button type="button" className="admin-outline" onClick={() => setCategoryFormOpen(false)}>Cancel</button><button className="admin-primary">Save category</button></div>
                    </form>
                </div>
            )}
            {adding && (
                <div className="admin-overlay admin-product-overlay">
                    <form className="admin-card admin-modal admin-product-modal" onSubmit={add}>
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
                            <label>Quantity type<select className="admin-input" value={newProduct.unitType} onChange={event => setNewProduct({ ...newProduct, unitType: event.target.value })}><option value="piece">Piece</option><option value="kg">Kilogram (kg)</option><option value="g">Gram (g)</option><option value="litre">Litre (L)</option><option value="ml">Millilitre (ml)</option></select></label>
                            <label>Amount per product<input className="admin-input" type="number" min="0.001" step="0.001" value={newProduct.unitQuantity} onChange={event => setNewProduct({ ...newProduct, unitQuantity: event.target.value })} required /></label>
                            <label>SKU<input className="admin-input" value={newProduct.sku} onChange={event => setNewProduct({ ...newProduct, sku: event.target.value })} required /><button type="button" className="admin-link" onClick={() => setNewProduct({ ...newProduct, sku: generateSku() })}>Regenerate SKU</button></label>
                            <label>
                                Barcode
                                <div className="ops-barcode-control">
                                    <input
                                        className="admin-input"
                                        value={newProduct.barcode}
                                        onChange={event => setNewProduct({ ...newProduct, barcode: event.target.value })}
                                        onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }}
                                        placeholder="Scan or type barcode"
                                        autoComplete="off"
                                    />
                                    <button type="button" className="admin-outline ops-barcode-scan" onClick={() => setScanningBarcode(true)}><ScanBarcode size={17} />Scan</button>
                                </div>
                            </label>
                            <label>Category<select className="admin-input" value={newProduct.category} onChange={event => setNewProduct({ ...newProduct, category: event.target.value })}>{categoryOptions.map(item => <option key={item}>{item}</option>)}</select></label>
                            <label>Supplier<select className="admin-input" value={newProduct.supplier} onChange={event => setNewProduct({ ...newProduct, supplier: event.target.value })}><option value="">Choose supplier</option>{supplierOptions.map(option => <option key={option.name}>{option.name}</option>)}</select></label>
                            <div className="ops-form-section-title">Pricing and tax</div>
                            {canViewCosts && <label>Buying price (KES)<input className="admin-input" type="number" min="0" value={newProduct.buyingPrice} onChange={event => setNewProduct({ ...newProduct, buyingPrice: event.target.value })} /></label>}
                            <label>Selling price (KES)<input className="admin-input" type="number" min="1" value={newProduct.price} onChange={event => setNewProduct({ ...newProduct, price: event.target.value })} required /></label>
                            {canViewCosts && <p className="ops-margin-preview">Margin: KES {Math.max(0, Number(newProduct.price || 0) - Number(newProduct.buyingPrice || 0)).toLocaleString('en-KE')} ({Number(newProduct.price) > 0 ? Math.round(Math.max(0, Number(newProduct.price) - Number(newProduct.buyingPrice || 0)) / Number(newProduct.price) * 100) : 0}%)</p>}
                            <label>VAT category<select className="admin-input" value={newProduct.vatCategory} onChange={event => setNewProduct({ ...newProduct, vatCategory: event.target.value })}><option value="standard">Standard 16%</option><option value="zero-rated">Zero-rated</option><option value="exempt">Exempt</option></select></label>
                            <label>Number of products in stock<input className="admin-input" type="number" min="0" step="1" value={newProduct.stock} onChange={event => setNewProduct({ ...newProduct, stock: event.target.value })} /></label>
                            <label>Reorder level<input className="admin-input" type="number" min="0" value={newProduct.reorderLevel} onChange={event => setNewProduct({ ...newProduct, reorderLevel: event.target.value })} /></label>
                            <label className="ops-check"><input type="checkbox" checked={newProduct.trackExpiry} onChange={event => setNewProduct({ ...newProduct, trackExpiry: event.target.checked })} />Track expiry dates</label>
                            {newProduct.trackExpiry && <label>Opening stock expiry date<input className="admin-input" type="date" min={localToday()} required value={newProduct.expiryDate} onChange={event => setNewProduct({ ...newProduct, expiryDate: event.target.value })} /><span className="admin-muted">This date applies to the opening stock quantity above.</span></label>}
                        </div>
                        <div className="ops-modal-actions"><button type="button" className="admin-outline" onClick={() => setAdding(false)}>Cancel</button><button className="admin-primary">Save product</button></div>
                    </form>
                </div>
            )}
            {scanningBarcode && <CameraScanner
                onDetected={barcode => {
                    setNewProduct(current => ({ ...current, barcode }));
                    setScanningBarcode(false);
                }}
                onClose={() => setScanningBarcode(false)}
                onError={notify}
            />}
            {editingProduct && (
                <div className="admin-overlay admin-product-overlay">
                    <form className="admin-card admin-modal admin-product-modal" onSubmit={saveEdit}>
                        <button type="button" className="admin-modal-close" onClick={() => setEditingProduct(null)} aria-label="Close edit product form"><X size={18} /></button>
                        <h2>Edit product</h2>
                        <div className="ops-add-product-grid">
                            <label>Name<input className="admin-input" value={editingProduct.name} onChange={event => setEditingProduct({ ...editingProduct, name: event.target.value })} required /></label>
                            <label>Quantity type<select className="admin-input" value={editingProduct.unitType} onChange={event => setEditingProduct({ ...editingProduct, unitType: event.target.value })}><option value="piece">Piece</option><option value="kg">Kilogram (kg)</option><option value="g">Gram (g)</option><option value="litre">Litre (L)</option><option value="ml">Millilitre (ml)</option></select></label>
                            <label>Amount per product<input className="admin-input" type="number" min="0.001" step="0.001" value={editingProduct.unitQuantity} onChange={event => setEditingProduct({ ...editingProduct, unitQuantity: event.target.value })} required /></label>
                            <label>SKU<input className="admin-input" value={editingProduct.sku} onChange={event => setEditingProduct({ ...editingProduct, sku: event.target.value })} /></label>
                            <label>Barcode<input className="admin-input" value={editingProduct.barcode} onChange={event => setEditingProduct({ ...editingProduct, barcode: event.target.value })} /></label>
                            <label>Category<select className="admin-input" value={editingProduct.category} onChange={event => setEditingProduct({ ...editingProduct, category: event.target.value })}>{editingProduct.category && !categoryOptions.includes(editingProduct.category) && <option>{editingProduct.category}</option>}{categoryOptions.map(item => <option key={item}>{item}</option>)}</select></label>
                            <label>Supplier<select className="admin-input" value={editingProduct.supplier} onChange={event => setEditingProduct({ ...editingProduct, supplier: event.target.value })}><option value="">No supplier</option>{editingProduct.supplier && !supplierOptions.some(option => option.name === editingProduct.supplier) && <option>{editingProduct.supplier}</option>}{supplierOptions.map(option => <option key={option.name}>{option.name}</option>)}</select></label>
                            <div className="ops-form-section-title">Pricing and tax</div>
                            {canViewCosts && <label>Buying price (KES)<input className="admin-input" type="number" min="0" step="0.01" value={editingProduct.buyingPrice} onChange={event => setEditingProduct({ ...editingProduct, buyingPrice: event.target.value })} required /></label>}
                            <label>Selling price (KES)<input className="admin-input" type="number" min="0" step="0.01" value={editingProduct.price} onChange={event => setEditingProduct({ ...editingProduct, price: event.target.value })} required /></label>
                            <label>Reorder level<input className="admin-input" type="number" min="0" step="1" value={editingProduct.reorderLevel} onChange={event => setEditingProduct({ ...editingProduct, reorderLevel: event.target.value })} /></label>
                            <label>VAT category<select className="admin-input" value={editingProduct.vatCategory} onChange={event => setEditingProduct({ ...editingProduct, vatCategory: event.target.value })}><option value="standard">Standard 16%</option><option value="zero-rated">Zero-rated</option><option value="exempt">Exempt</option></select></label>
                            <p className="admin-muted">Expiry tracking is set when the product is created. Expiry dates are recorded per stock batch.</p>
                        </div>
                        <p className="admin-muted">Stock is managed separately using receive stock and stock adjustment.</p>
                        <div className="ops-modal-actions"><button type="button" className="admin-outline" onClick={() => setEditingProduct(null)}>Cancel</button><button className="admin-primary">Save changes</button></div>
                    </form>
                </div>
            )}
        </>
    );
}
