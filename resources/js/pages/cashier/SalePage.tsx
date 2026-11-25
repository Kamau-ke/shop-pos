import { useEffect, useMemo, useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import type { KeyboardEvent } from 'react';
import type { CartItem, PaymentMethod, Product, Sale } from '../../types';
import { categoryMap, money, products as seedProducts } from '../../data/products';
import TopBar from '../../components/TopBar';
import ProductPanel from '../../components/ProductPanel';
import CartPanel from '../../components/CartPanel';
import PaymentModal from '../../components/PaymentModal';
import DiscountModal from '../../components/DiscountModal';
import HeldSalesPage, { type HeldSale } from './HeldSalesPage';
import SalesHistoryPage, { createSampleSales } from './SalesHistoryPage';
import AdminPage from '../admin/AdminPage';
import type { StaffMember } from '../admin/types';
import { canAccess, canAccessAny } from '../../lib/permissions';

interface SalePageProps { onLogout: () => void; onComplete: (sale: Sale) => void; initialProducts?: Product[]; initialStaff?: StaffMember[] }

export default function SalePage({ onLogout, onComplete, initialProducts, initialStaff }: SalePageProps) {
  type ShiftRecord = { id: number; openedAt: string | null; openingCash: number; closedAt: string | null; countedCash: number | null; expectedCash: number; open: boolean };
  const { auth, currentShift, shiftHistory = [] } = usePage<{ auth?: { user?: { role?: string }; isAdmin?: boolean; permissions?: string[] }; currentShift?: ShiftRecord | null; shiftHistory?: ShiftRecord[] }>().props;
  const canHold = canAccess(auth, 'sale.hold');
  const canRequestDiscount = canAccess(auth, 'discount.request');
  const canOpenAdmin = auth?.user?.role?.toLowerCase() !== 'cashier' && canAccessAny(auth, ['dashboard.view', 'products.view', 'reports.view', 'staff.manage', 'settings.manage', 'discount.approve', 'sales.view_all', 'sales.void', 'sales.refund', 'suppliers.manage', 'activity.view', 'roles.manage', 'stock.view']);
  const [search, setSearch] = useState('');
  const [inventory, setInventory] = useState<Product[]>(() => {
    if (initialProducts) return initialProducts;
    try { const saved = localStorage.getItem('pos-products'); return saved ? JSON.parse(saved) as Product[] : seedProducts; } catch { return seedProducts; }
  });
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [discount, setDiscount] = useState(0);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [tendered, setTendered] = useState('');
  const [reference, setReference] = useState('');
  const [heldSales, setHeldSales] = useState<HeldSale[]>([
    { id: -1, label: '[LABEL: Lady in red]', heldAt: '10:42', items: [{ productId: 1, name: 'Sample item', unitPrice: 160, quantity: 4 }], discount: 0, total: 640 },
    { id: -2, label: '[LABEL]', heldAt: '11:05', items: [{ productId: 2, name: 'Sample item', unitPrice: 105, quantity: 2 }], discount: 0, total: 210 },
  ]);
  const [showHeldSales, setShowHeldSales] = useState(false);
  const [showSalesHistory, setShowSalesHistory] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const shiftOpen = Boolean(currentShift?.open);
  const [sales, setSales] = useState<Sale[]>(() => { try { const saved = localStorage.getItem('pos-sales-history'); return saved ? JSON.parse(saved) as Sale[] : createSampleSales(); } catch { return createSampleSales(); } });
  const [toast, setToast] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const total = Math.max(0, subtotal - discount);
  const received = Number(tendered) || 0;
  const change = Math.max(0, received - total);
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const filtered = useMemo(() => inventory.filter(product => product.active && (category === 'All' || product.categoryId === categoryMap[category]) && `${product.name} ${product.sku} ${product.barcode}`.toLowerCase().includes(search.toLowerCase())), [inventory, category, search]);
  const focusSearch = () => requestAnimationFrame(() => searchRef.current?.focus());
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2200); };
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
    try { localStorage.setItem('pos-products', JSON.stringify(initialProducts)); } catch { /* server inventory remains available for this session */ }
  }, [initialProducts]);

  useEffect(() => { focusSearch(); }, []);
  const addProduct = (product?: Product) => {
    if (!product) { notify('No matching product found'); focusSearch(); return; }
    if (product.stock <= 0) notify(`${product.name} is out of stock · sale allowed`);
    setCart(current => { const existing = current.find(item => item.productId === product.id); return existing ? current.map(item => item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item) : [...current, { productId: product.id, name: product.name, unitPrice: product.sellingPrice, quantity: 1 }]; });
    setSelected(product.id); setSearch(''); focusSearch();
  };
  const removeProduct = (id: number) => { setCart(current => current.filter(item => item.productId !== id)); setSelected(null); focusSearch(); };
  const changeQuantity = (id: number, delta: number) => { setCart(current => current.map(item => item.productId === id ? { ...item, quantity: item.quantity + delta } : item).filter(item => item.quantity > 0)); setSelected(id); focusSearch(); };
  const clearSale = () => { setCart([]); setDiscount(0); setSelected(null); setSearch(''); focusSearch(); };
  const holdSale = () => { if (!cart.length) return; const now = new Date(); setHeldSales(current => [{ id: now.getTime(), label: '', heldAt: now.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', hour12: false }), items: cart, discount, total }, ...current]); clearSale(); notify('Sale held'); };
  const resumeHeldSale = (sale: HeldSale) => { setCart(sale.items); setDiscount(sale.discount); setHeldSales(current => current.filter(item => item.id !== sale.id)); setShowHeldSales(false); };
  const startPayment = () => { if (!cart.length) return; if (!shiftOpen) { notify('Open a shift before charging a sale'); return; } setMethod('cash'); setTendered(String(total)); setReference(''); setPaymentOpen(true); };
  const completePayment = () => {
    if (method === 'cash' && received < total) { notify('Amount received is less than the total'); return; }
    if (method === 'card' && !reference.trim()) { notify('Enter the card slip number'); return; }
    const now = new Date();
    const id = now.getTime();
    const sale: Sale = { id, shopId: 1, receiptNo: `R-${now.toISOString().slice(0, 10).replaceAll('-', '')}-${String(id).slice(-4)}`, cashierId: 1,
      items: cart.map((item, index) => ({ id: index + 1, saleId: id, productId: item.productId, name: item.name, unitPrice: item.unitPrice, quantity: item.quantity, lineTotal: item.unitPrice * item.quantity })),
      payments: [{ id: 1, saleId: id, method, amount: method === 'cash' ? received : total, ...(reference ? { reference } : {}) }], subtotal, discount, total,
      amountTendered: method === 'cash' ? received : total, change: method === 'cash' ? change : 0, status: 'completed', createdAt: now.toISOString() };
    setSales(current => { const updated = [sale, ...current]; try { localStorage.setItem('pos-sales-history', JSON.stringify(updated)); } catch { /* keep the current session history */ } return updated; });
    setInventory(current => { const updated = current.map(product => { const line = cart.find(item => item.productId === product.id); return line ? { ...product, stock: Math.max(0, product.stock - line.quantity) } : product; }); try { localStorage.setItem('pos-products', JSON.stringify(updated)); } catch { /* keep the current session inventory */ } return updated; });
    setPaymentOpen(false); setCart([]); setDiscount(0); onComplete(sale);
  };
  const handleSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || !search.trim()) return;
    event.preventDefault();
    const exact = inventory.find(product => product.active && (product.barcode?.toLowerCase() === search.trim().toLowerCase() || product.sku?.toLowerCase() === search.trim().toLowerCase()));
    addProduct(exact || filtered[0]);
  };
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'F2') { event.preventDefault(); startPayment(); }
      if (event.key === 'Escape') { if (paymentOpen) setPaymentOpen(false); else if (discountOpen) setDiscountOpen(false); else { setSearch(''); focusSearch(); } }
      if (event.key === 'Delete' && !paymentOpen && !discountOpen && selected !== null) removeProduct(selected);
      if (event.key === 'Enter' && paymentOpen) { event.preventDefault(); completePayment(); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paymentOpen, discountOpen, selected, cart, total, method, tendered, reference, shiftOpen]);

  if (showHeldSales && canHold) return <HeldSalesPage sales={heldSales} onBack={() => setShowHeldSales(false)} onAdmin={openAdmin} onLogout={onLogout} onResume={resumeHeldSale} onDelete={id => setHeldSales(current => current.filter(sale => sale.id !== id))}/>;
  if (showSalesHistory) return <SalesHistoryPage sales={sales} onBack={() => setShowSalesHistory(false)} onAdmin={openAdmin} onLogout={onLogout}/>;
  if (showAdmin) return <AdminPage staff={initialStaff} initialProducts={inventory} onBack={() => { try { const saved = localStorage.getItem('pos-products'); if (saved) setInventory(JSON.parse(saved) as Product[]); } catch { /* retain the current inventory */ } refreshSales(); setShowAdmin(false); }} onSalesHistory={() => { refreshSales(); setShowAdmin(false); setShowSalesHistory(true); }} onLogout={onLogout}/>;
  return <div className="app-shell"><TopBar heldCount={heldSales.length} shiftOpen={shiftOpen} shiftDetails={shiftDetails} onHeldSales={() => setShowHeldSales(true)} onAdmin={openAdmin} onShiftAction={handleShiftAction} onLogout={onLogout}/><main className="sale-layout">
    <ProductPanel filtered={filtered} category={category} search={search} selected={selected} searchRef={searchRef} onCategory={value => { setCategory(value); focusSearch(); }} onSearch={setSearch} onSearchKey={handleSearchKey} onAdd={addProduct} onClearSearch={() => { setSearch(''); focusSearch(); }}/>
    <CartPanel cart={cart} selected={selected} subtotal={subtotal} discount={discount} total={total} onSelect={setSelected} onQuantity={changeQuantity} onRemove={removeProduct} onDiscount={() => setDiscountOpen(true)} onHold={holdSale} onClear={clearSale} onPay={startPayment} canRequestDiscount={canRequestDiscount} canHold={canHold}/>
  </main>{paymentOpen && <PaymentModal total={total} itemCount={itemCount} method={method} tendered={tendered} reference={reference} onMethod={value => { setMethod(value); setTendered(String(total)); }} onTendered={setTendered} onReference={setReference} onClose={() => { setPaymentOpen(false); focusSearch(); }} onConfirm={completePayment} />}{discountOpen && canRequestDiscount && <DiscountModal subtotal={subtotal} currentDiscount={discount} onClose={() => { setDiscountOpen(false); focusSearch(); }} onApply={amount => { setDiscount(amount); setDiscountOpen(false); focusSearch(); }} />}{toast && <div className="toast">{toast}</div>}</div>;
}
