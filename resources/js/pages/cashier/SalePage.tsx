import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import type { KeyboardEvent } from 'react';
import type { CartItem, ExpiryLot, PaymentMethod, Product, Sale } from '../../types';
import { categoryMap, money, products as seedProducts } from '../../data/products';
import CashierLayout from '../../components/CashierLayout';
import ProductPanel from '../../components/ProductPanel';
import CartPanel from '../../components/CartPanel';
import PaymentModal from '../../components/PaymentModal';
import DiscountModal from '../../components/DiscountModal';
import HeldSalesPage, { type HeldSale } from './HeldSalesPage';
import SalesHistoryPage, { createSampleSales } from './SalesHistoryPage';
import AdminPage from '../admin/AdminPage';
import type { StaffMember } from '../admin/types';
import { canAccess, canAccessAny } from '../../lib/permissions';

interface SalePageProps { onLogout: () => void; onComplete: (sale: Sale) => void; initialProducts?: Product[]; initialProductsAsOf?: string; initialCategories?: string[]; initialExpiryLots?: ExpiryLot[]; initialStaff?: StaffMember[] }

const localDateKey = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export default function SalePage({ onLogout, onComplete, initialProducts, initialProductsAsOf, initialCategories, initialExpiryLots = [], initialStaff }: SalePageProps) {
  type ShiftRecord = { id: number; openedAt: string | null; openingCash: number; closedAt: string | null; countedCash: number | null; expectedCash: number; open: boolean };
  const { auth, currentShift, shiftHistory = [] } = usePage<{ auth?: { user?: { id?: number; role?: string }; isAdmin?: boolean; permissions?: string[] }; currentShift?: ShiftRecord | null; shiftHistory?: ShiftRecord[] }>().props;
  const canHold = canAccess(auth, 'sale.hold');
  const canRequestDiscount = canAccess(auth, 'discount.request');
  const requestedView = new URLSearchParams(window.location.search).get('view');
  const canOpenAdmin = auth?.user?.role?.toLowerCase() !== 'cashier' && canAccessAny(auth, ['dashboard.view', 'products.view', 'reports.view', 'staff.manage', 'settings.manage', 'discount.approve', 'sales.view_all', 'sales.void', 'sales.refund', 'suppliers.manage', 'activity.view', 'roles.manage', 'stock.view']);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [productsAsOf, setProductsAsOf] = useState(initialProductsAsOf ?? new Date(0).toISOString());
  const [inventory, setInventory] = useState<Product[]>(() => {
    if (initialProducts) return initialProducts;
    return seedProducts;
  });
  const inventoryRef = useRef(inventory);
  const [category, setCategory] = useState('All');
  const [catalogView, setCatalogView] = useState<'sale' | 'available' | 'low-stock' | 'almost-expiry'>(() => requestedView === 'available' || requestedView === 'low-stock' ? requestedView : 'sale');
  const categoryNames = useMemo(() => initialCategories?.length ? ['All', ...initialCategories] : ['All', 'Drinks', 'Snacks', 'Household', 'Bakery'], [initialCategories]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const cartRef = useRef<CartItem[]>(cart);
  const [selected, setSelected] = useState<number | null>(null);
  const [discount, setDiscount] = useState(0);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [tendered, setTendered] = useState('');
  const [reference, setReference] = useState('');
  const heldStorageKey = `pos-held-sales-${auth?.user?.id ?? 'local'}`;
  const [heldSales, setHeldSales] = useState<HeldSale[]>(() => {
    try {
      const saved = localStorage.getItem(heldStorageKey);
      if (!saved) return [];
      const data = JSON.parse(saved) as { date: string; sales: HeldSale[] };
      return data.date === localDateKey() ? data.sales : [];
    } catch { return []; }
  });
  const [showHeldSales, setShowHeldSales] = useState(requestedView === 'held');
  const [showSalesHistory, setShowSalesHistory] = useState(requestedView === 'history');
  const [showAdmin, setShowAdmin] = useState(false);
  const shiftOpen = Boolean(currentShift?.open);
  const [sales, setSales] = useState<Sale[]>(() => { try { const saved = localStorage.getItem('pos-sales-history'); return saved ? JSON.parse(saved) as Sale[] : createSampleSales(); } catch { return createSampleSales(); } });
  const [toast, setToast] = useState('');
  const [submittingSale, setSubmittingSale] = useState(false);
  const [customerName, setCustomerName] = useState('');
  // One key per payment attempt: a retry after a timeout re-sends the same key, so the server returns the first sale instead of creating a duplicate.
  const idempotencyKeyRef = useRef<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const total = Math.max(0, subtotal - discount);
  const received = Number(tendered) || 0;
  const change = Math.max(0, received - total);
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const barcodeMap = useMemo(() => new Map(inventory.flatMap(product => product.barcode ? [[product.barcode.toLowerCase(), product] as const] : [])), [inventory]);
  const skuMap = useMemo(() => new Map(inventory.flatMap(product => product.sku ? [[product.sku.toLowerCase(), product] as const] : [])), [inventory]);
  const filtered = useMemo(() => inventory.filter(product => product.active && (catalogView !== 'low-stock' || product.stock <= product.reorderLevel) && (category === 'All' || (product.categoryName ? product.categoryName === category : product.categoryId === categoryMap[category])) && `${product.name} ${product.sku ?? ''} ${product.barcode ?? ''}`.toLowerCase().includes(debouncedSearch.toLowerCase())), [inventory, category, debouncedSearch, catalogView]);
  const focusSearch = useCallback(() => requestAnimationFrame(() => searchRef.current?.focus()), []);
  const notify = useCallback((message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2200); }, []);
  const openAdmin = () => { if (!canOpenAdmin) return; setShowHeldSales(false); setShowSalesHistory(false); setShowAdmin(true); };
  const handleShiftAction = () => {
    const amountLabel = shiftOpen ? 'Counted cash at close (KES)' : 'Opening cash (KES)';
    const entered = window.prompt(amountLabel, '0');
    if (entered === null) return;
    const amount = Number(entered);
    if (!Number.isFinite(amount) || amount < 0) { notify('Enter a valid cash amount'); return; }
    if (shiftOpen && currentShift) {
      router.post(`/shifts/${currentShift.id}/close`, { counted_cash: amount }, {
        preserveScroll: true,
        onSuccess: () => notify('Shift closed'),
        onError: errors => notify(Object.values(errors)[0] || 'Could not close the shift.'),
      });
    } else {
      router.post('/shifts/open', { opening_cash: amount }, {
        preserveScroll: true,
        onSuccess: () => notify('Shift opened'),
        onError: errors => notify(Object.values(errors)[0] || 'Could not open the shift.'),
      });
    }
  };
  const lastShift = shiftHistory[0];
  const shiftDetails = currentShift
    ? `Opening ${money(currentShift.openingCash)} · Expected ${money(currentShift.expectedCash)}`
    : lastShift
      ? `Last shift: opened ${money(lastShift.openingCash)} · closed ${lastShift.countedCash === null ? '—' : money(lastShift.countedCash)}`
      : 'No shift recorded';
  const refreshSales = () => { try { const saved = localStorage.getItem('pos-sales-history'); if (saved) setSales(JSON.parse(saved) as Sale[]); } catch { /* retain the current session history */ } };

  useEffect(() => {
    if (!initialProducts) return;
    setInventory(initialProducts);
    if (initialProductsAsOf) setProductsAsOf(initialProductsAsOf);
  }, [initialProducts]);
  useEffect(() => { inventoryRef.current = inventory; }, [inventory]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 200);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const refresh = async () => {
      try {
        const response = await fetch(`/products/changes?since=${encodeURIComponent(productsAsOf)}`, { headers: { Accept: 'application/json' } });
        if (!response.ok) return;
        const result = await response.json() as { products: Array<{ id: number; name: string; barcode: string | null; selling_price: number; stock: number; active: boolean }>; serverTime: string };
        const knownIds = new Set(inventoryRef.current.map(product => product.id));
        if (result.products.some(product => product.active && !knownIds.has(product.id))) {
          router.reload({ only: ['products', 'productsAsOf'], preserveState: true, preserveScroll: true });
          return;
        }
        setInventory(current => {
          const changes = new Map(result.products.map(product => [product.id, product]));
          let modified = false;
          const next = current.map(product => {
            const change = changes.get(product.id);
            if (!change || (product.name === change.name && product.barcode === (change.barcode ?? undefined) && product.sellingPrice === change.selling_price && product.stock === change.stock && product.active === change.active)) return product;
            modified = true;
            return { ...product, name: change.name, barcode: change.barcode ?? undefined, sellingPrice: change.selling_price, stock: change.stock, active: change.active };
          });
          return modified ? next : current;
        });
        setProductsAsOf(result.serverTime);
      } catch { /* keep the in-memory catalog for offline sales */ }
    };
    const timer = window.setInterval(() => { void refresh(); }, 60_000);
    return () => window.clearInterval(timer);
  }, [productsAsOf]);

  useEffect(() => { focusSearch(); }, []);
  useEffect(() => { cartRef.current = cart; }, [cart]);
  useEffect(() => {
    try { localStorage.setItem(heldStorageKey, JSON.stringify({ date: localDateKey(), sales: heldSales })); } catch { /* held sales remain available until this page closes */ }
  }, [heldSales, heldStorageKey]);
  const addProduct = useCallback((product?: Product) => {
    if (!product) { notify('No matching product found'); focusSearch(); return; }
    const quantityInCart = cartRef.current.find(item => item.productId === product.id)?.quantity ?? 0;
    if (quantityInCart >= product.stock) { notify(`${product.name} has only ${product.stock} in stock`); focusSearch(); return; }
    setCart(current => { const existing = current.find(item => item.productId === product.id); return existing ? current.map(item => item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item) : [...current, { productId: product.id, name: product.name, unitType: product.unitType, unitQuantity: product.unitQuantity, unitPrice: product.sellingPrice, quantity: 1 }]; });
    setSelected(product.id); setSearch(''); focusSearch();
  }, [inventory, notify, focusSearch]);
  const removeProduct = (id: number) => { setCart(current => current.filter(item => item.productId !== id)); setSelected(null); focusSearch(); };
  const changeQuantity = (id: number, delta: number) => {
    const line = cart.find(item => item.productId === id);
    const product = inventory.find(item => item.id === id);
    if (delta > 0 && line && product && line.quantity >= product.stock) { notify(`${product.name} has only ${product.stock} in stock`); return; }
    setCart(current => current.map(item => item.productId === id ? { ...item, quantity: item.quantity + delta } : item).filter(item => item.quantity > 0)); setSelected(id); focusSearch();
  };
  const clearSale = () => { setCart([]); setDiscount(0); setSelected(null); setSearch(''); focusSearch(); };
  const holdSale = () => {
    if (!cart.length) return;
    const label = window.prompt('Customer name or reference (optional):', '');
    if (label === null) return;
    const now = new Date();
    setHeldSales(current => [{ id: now.getTime(), label: label.trim(), heldAt: now.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', hour12: false }), items: cart, discount, total }, ...current]);
    clearSale();
    notify('Sale held');
  };
  const resumeHeldSale = (sale: HeldSale) => { setCart(sale.items); setDiscount(sale.discount); setHeldSales(current => current.filter(item => item.id !== sale.id)); setShowHeldSales(false); };
  const startPayment = () => { if (!cart.length) return; if (!shiftOpen) { notify('Open a shift before charging a sale'); return; } setMethod('cash'); setTendered(String(total)); setReference(''); setCustomerName(''); idempotencyKeyRef.current = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`; setPaymentOpen(true); };
  const completePayment = () => {
    if (submittingSale) return;
    if (method === 'cash' && received < total) { notify('Amount received is less than the total'); return; }
    const mpesaCode = reference.trim().toUpperCase();
    if (method === 'mpesa' && mpesaCode && !/^[A-Z0-9]{10}$/.test(mpesaCode)) { notify('An M-Pesa code has 10 letters and digits, or leave it blank'); return; }
    if (method === 'credit' && !customerName.trim()) { notify('Enter the customer name for a credit sale'); return; }
    setSubmittingSale(true);
    const idempotencyKey = idempotencyKeyRef.current ?? (idempotencyKeyRef.current = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
    router.post('/sales', {
      items: cart.map(item => ({ product_id: item.productId, quantity: item.quantity })),
      payment: {
        method,
        amount: method === 'cash' ? received : total,
        reference: method === 'mpesa' && mpesaCode ? mpesaCode : undefined,
        customer_name: method === 'credit' ? customerName.trim() : undefined,
      },
      discount,
      idempotency_key: idempotencyKey,
    }, {
      preserveScroll: true,
      onSuccess: page => {
        const sale = (page.flash as { completedSale?: Sale } | undefined)?.completedSale;
        if (!sale) { notify('Sale was saved, but its receipt could not be loaded.'); return; }
        idempotencyKeyRef.current = null;
        setPaymentOpen(false);
        setCart([]);
        setDiscount(0);
        setSales(current => {
          const updated = [sale, ...current];
          try { localStorage.setItem('pos-sales-history', JSON.stringify(updated)); } catch { /* retain the current session history */ }
          return updated;
        });
        onComplete(sale);
      },
      onError: errors => notify(Object.values(errors)[0] || 'Could not complete the sale.'),
      onHttpException: response => notify(`Could not complete the sale (server error ${response.status}).`),
      onNetworkError: () => notify('Could not reach the shop server. Check the connection and try again.'),
      onFinish: () => setSubmittingSale(false),
    });
  };
  const handleSearchKey = useCallback((event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || !search.trim()) return;
    event.preventDefault();
    const code = search.trim().toLowerCase();
    const exact = barcodeMap.get(code) ?? skuMap.get(code);
    if (exact?.active) {
      setCategory('All');
      setSearch(exact.barcode || exact.sku || exact.name);
    }
  }, [search, barcodeMap, skuMap]);
  const onCategoryChange = useCallback((value: string) => { setCategory(value); focusSearch(); }, [focusSearch]);
  const onBarcode = useCallback((value: string) => {
    const code = value.trim().toLowerCase();
    const product = barcodeMap.get(code) ?? skuMap.get(code);
    if (product?.active) { setCategory('All'); setSearch(product.barcode || product.sku || product.name); focusSearch(); }
    else { setCategory('All'); setSearch(value); notify('No product matches this barcode'); focusSearch(); }
  }, [barcodeMap, skuMap, notify, focusSearch]);
  const onClearSearch = useCallback(() => { setSearch(''); focusSearch(); }, [focusSearch]);
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'F2') { event.preventDefault(); startPayment(); }
      if (event.key === 'Escape') { if (paymentOpen) setPaymentOpen(false); else if (discountOpen) setDiscountOpen(false); else { setSearch(''); focusSearch(); } }
      if (event.key === 'Delete' && !paymentOpen && !discountOpen && selected !== null) removeProduct(selected);
      if (event.key === 'Enter' && paymentOpen) { event.preventDefault(); completePayment(); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paymentOpen, discountOpen, selected, cart, total, method, tendered, reference, customerName, shiftOpen]);

  const goToSale = () => { setShowHeldSales(false); setShowSalesHistory(false); setCatalogView('sale'); setSearch(''); setCategory('All'); };
  const goToAvailableProducts = () => { setShowHeldSales(false); setShowSalesHistory(false); setCatalogView('available'); setSearch(''); setCategory('All'); };
  const goToLowStock = () => { setShowHeldSales(false); setShowSalesHistory(false); setCatalogView('low-stock'); setSearch(''); setCategory('All'); };
  const goToSalesHistory = () => { setShowHeldSales(false); setShowSalesHistory(true); };
  const goToHeldSales = () => { setShowSalesHistory(false); setShowHeldSales(true); };
  const cashierLayoutProps = { heldCount: heldSales.length, shiftOpen, shiftDetails, onSale: goToSale, onAvailableProducts: goToAvailableProducts, onLowStock: goToLowStock, onSalesHistory: goToSalesHistory, onHeldSales: goToHeldSales, onAdmin: openAdmin, onShiftAction: handleShiftAction, onLogout };

  if (showHeldSales && canHold) return <CashierLayout {...cashierLayoutProps} activeView="held" className="cashier-subpage-content"><HeldSalesPage sales={heldSales} onResume={resumeHeldSale} onDelete={id => setHeldSales(current => current.filter(sale => sale.id !== id))}/></CashierLayout>;
  if (showSalesHistory) return <CashierLayout {...cashierLayoutProps} activeView="history" className="cashier-subpage-content"><SalesHistoryPage sales={sales}/></CashierLayout>;
  if (showAdmin) return <AdminPage staff={initialStaff} initialProducts={inventory} onBack={() => { refreshSales(); setShowAdmin(false); }} onSalesHistory={() => { refreshSales(); setShowAdmin(false); setShowSalesHistory(true); }} onLogout={onLogout}/>;
  return <CashierLayout {...cashierLayoutProps} activeView={catalogView === 'almost-expiry' ? 'available' : catalogView} className="cashier-sale-content"><main className="sale-layout">
    <ProductPanel filtered={filtered} categories={categoryNames} category={category} search={search} selected={selected} view={catalogView} expiryLots={initialExpiryLots} onViewChange={view => { setCatalogView(view); setSearch(''); setCategory('All'); }} searchRef={searchRef} onCategory={onCategoryChange} onSearch={setSearch} onSearchKey={handleSearchKey} onAdd={addProduct} onClearSearch={onClearSearch} onBarcode={onBarcode} onScanError={notify}/>
    <CartPanel cart={cart} selected={selected} subtotal={subtotal} discount={discount} total={total} onSelect={setSelected} onQuantity={changeQuantity} onRemove={removeProduct} onDiscount={() => setDiscountOpen(true)} onHold={holdSale} onClear={clearSale} onPay={startPayment} canRequestDiscount={canRequestDiscount} canHold={canHold}/>
  </main>{paymentOpen && <PaymentModal total={total} itemCount={itemCount} method={method} tendered={tendered} reference={reference} customerName={customerName} onCustomerName={setCustomerName} onMethod={value => { setMethod(value); setTendered(String(total)); }} onTendered={setTendered} onReference={setReference} onClose={() => { if (!submittingSale) setPaymentOpen(false); focusSearch(); }} onConfirm={completePayment} />}{discountOpen && canRequestDiscount && <DiscountModal subtotal={subtotal} currentDiscount={discount} onClose={() => { setDiscountOpen(false); focusSearch(); }} onApply={amount => { setDiscount(amount); setDiscountOpen(false); focusSearch(); }} />}{toast && <div className="toast">{toast}</div>}</CashierLayout>;
}
