import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Product, Sale } from '../../types/types';
import type { SettingsData } from './types';
import AdminTitle from '../../components/admin/AdminTitle';
import { money } from '../../data/products';

type Tab = 'M-Pesa payments' | 'Discount approvals' | 'Sale detail' | 'Suppliers' | 'Activity log' | 'Analytics' | 'Roles' | 'Setup wizard' | 'Cashier shift';
type InboxPayment = { id: number; code: string; time: string; name: string; amount: number; status: 'Unclaimed' | 'Matched' | 'Ignored'; sale?: string };
type DiscountRequest = { id: number; cashier: string; sale: string; total: number; amount: number; reason: string; status: 'Pending' | 'Approved' | 'Rejected' };
type Supplier = { id: number; name: string; phone: string; email: string; pin: string; products: number };
type Activity = { id: number; time: string; user: string; role: string; action: string; details: string };
type RoleProfile = { name: string; users: number; permissions: string[]; builtIn?: boolean };
type Shift = { opened: boolean; openingCash: number; openedAt?: string; closedAt?: string; countedCash?: number };

const load = <T,>(key: string, fallback: T): T => {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback; } catch { return fallback; }
};
const store = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* keep the current session state */ } };
const seedInbox: InboxPayment[] = [
  { id: 1, code: 'QXY7K2L9PA', time: '12:10', name: 'JOHN D.', amount: 540, status: 'Unclaimed' },
  { id: 2, code: 'QXY7K1H2MM', time: '12:04', name: 'MARY W.', amount: 150, status: 'Matched', sale: '#0062' },
  { id: 3, code: 'QXY7J8D0TT', time: '11:40', name: 'Unclaimed payment', amount: 1200, status: 'Unclaimed' },
  { id: 4, code: 'QXY7J6A0XY', time: '11:20', name: 'Unclaimed payment', amount: 10, status: 'Unclaimed' },
  { id: 5, code: 'QXY7J0K4BB', time: '10:55', name: 'Matched payment', amount: 8750, status: 'Matched', sale: '#0060' },
];
const seedDiscounts: DiscountRequest[] = [
  { id: 64, cashier: 'Alex Kimani', sale: '#0064', total: 540, amount: 50, reason: 'Regular customer', status: 'Pending' },
];
const seedSuppliers: Supplier[] = [
  { id: 1, name: 'Nairobi Wholesale', phone: '0712 000 001', email: 'orders@nairobi.example', pin: '', products: 14 },
  { id: 2, name: 'City Bakers', phone: '0712 000 002', email: '', pin: '', products: 9 },
];
const seedActivity: Activity[] = [
  { id: 1, time: '12:14', user: 'Sam Manager', role: 'Manager', action: 'Refund', details: 'Sale #0063, KES 150, reason: returned' },
  { id: 2, time: '12:02', user: 'Sam Manager', role: 'Manager', action: 'Discount approved', details: 'Sale #0064, KES 50 for Alex Kimani' },
  { id: 3, time: '11:40', user: 'Sam Manager', role: 'Manager', action: 'Price changed', details: 'Sugar 1kg: 140 to 150' },
  { id: 4, time: '11:15', user: 'Sam Manager', role: 'Manager', action: 'Stock received', details: 'Milk 500ml +30, supplier Nairobi Wholesale' },
  { id: 5, time: '09:00', user: 'Shop Admin', role: 'Admin', action: 'Setting changed', details: 'Credit (tab) payments disabled' },
];
const permissionOptions = ['Sale screen', 'Sell', 'Hold sales', 'Request discount', 'Approve discounts', 'Sales history', 'View own sales', 'View all sales', 'Void sale', 'Refund sale', 'View products', 'Add products', 'Edit and delete', 'See buying price', 'View stock levels', 'Receive stock', 'Adjust or write off', 'Manage suppliers', 'View dashboard', 'View reports', 'See profit', 'View activity log', 'Add staff', 'Reset passwords', 'Manage roles', 'Change settings'];
const seedRoles: RoleProfile[] = [
  { name: 'Admin', users: 1, permissions: permissionOptions, builtIn: true },
  { name: 'Manager', users: 2, permissions: ['Sale screen', 'Sell', 'Hold sales', 'Approve discounts', 'Sales history', 'View all sales', 'Void sale', 'Refund sale', 'View products', 'Add products', 'Edit and delete', 'See buying price', 'View stock levels', 'Receive stock', 'Adjust or write off', 'Manage suppliers', 'View dashboard', 'View reports', 'See profit', 'View activity log', 'Add staff', 'Reset passwords', 'Change settings'], builtIn: true },
  { name: 'Supervisor', users: 1, permissions: ['Sale screen', 'Sell', 'Hold sales', 'Approve discounts', 'Sales history', 'View all sales', 'View products', 'View stock levels', 'Receive stock', 'View dashboard', 'View reports'], builtIn: true },
  { name: 'Cashier', users: 4, permissions: ['Sale screen', 'Sell', 'Hold sales', 'Request discount', 'Sales history', 'View own sales'], builtIn: true },
];

export default function AdminOperations({ products, onProducts, onGoProducts, onGoStaff, sales, onSales, settings, onSettings, notify }: {
  products: Product[]; onProducts: (products: Product[]) => void; onGoProducts: () => void; onGoStaff: () => void; sales: Sale[]; onSales: (sales: Sale[]) => void; settings: SettingsData; onSettings: (settings: SettingsData) => void; notify: (message: string) => void;
}) {
  const [tab, setTab] = useState<Tab>('M-Pesa payments');
  const tabs: Tab[] = ['M-Pesa payments', 'Discount approvals', 'Sale detail', 'Suppliers', 'Activity log', 'Analytics', 'Roles', 'Setup wizard', 'Cashier shift'];
  return <>
    <nav className="admin-ops-tabs" aria-label="Operations">
      {tabs.map(item => <button key={item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>{item}</button>)}
    </nav>
    {tab === 'M-Pesa payments' && <MpesaInbox sales={sales} />}
    {tab === 'Discount approvals' && <DiscountApprovals />}
    {tab === 'Sale detail' && <SaleDetail sales={sales} products={products} onProducts={onProducts} onSales={onSales} notify={notify} />}
    {tab === 'Suppliers' && <Suppliers />}
    {tab === 'Activity log' && <ActivityLog />}
    {tab === 'Analytics' && <Analytics sales={sales} products={products} />}
    {tab === 'Roles' && <Roles />}
    {tab === 'Setup wizard' && <SetupWizard notify={notify} onProducts={onGoProducts} onStaff={onGoStaff} onTab={setTab} settings={settings} onSettings={onSettings} />}
    {tab === 'Cashier shift' && <CashierShift sales={sales} notify={notify} />}
  </>;
}

function MpesaInbox({ sales }: { sales: Sale[] }) {
  const [rows, setRows] = useState<InboxPayment[]>(() => load('pos-mpesa-inbox', seedInbox));
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All');
  const [formOpen, setFormOpen] = useState(false);
  const [newPayment, setNewPayment] = useState({ code: '', name: '', amount: '' });
  const visible = rows.filter(row => (status === 'All' || row.status === status) && `${row.code} ${row.name}`.toLowerCase().includes(query.toLowerCase()));
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const matched = rows.filter(row => row.status === 'Matched').reduce((sum, row) => sum + row.amount, 0);
  const update = (next: InboxPayment[]) => { setRows(next); store('pos-mpesa-inbox', next); };
  const add = (event: FormEvent) => {
    event.preventDefault();
    const amount = Number(newPayment.amount);
    if (!newPayment.code.trim() || amount <= 0) return;
    update([{ id: Date.now(), code: newPayment.code.trim().toUpperCase(), name: newPayment.name.trim() || 'Manual entry', amount, time: new Date().toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', hour12: false }), status: 'Unclaimed' }, ...rows]);
    setNewPayment({ code: '', name: '', amount: '' }); setFormOpen(false);
  };
  return <>
    <AdminTitle title="M-Pesa payments" right={<button className="admin-primary" onClick={() => setFormOpen(value => !value)}>Add payment manually</button>} />
    <div className="admin-stat-grid"><Stat label="Received today" value={money(total)} /><Stat label="Matched to sales" value={money(matched)} /><Stat label="Unclaimed" value={`${rows.filter(row => row.status === 'Unclaimed').length} · ${money(total - matched)}`} /></div>
    {formOpen && <form className="admin-card ops-form-row" onSubmit={add}><label>Transaction code<input className="admin-input" value={newPayment.code} onChange={event => setNewPayment({ ...newPayment, code: event.target.value })} required /></label><label>Name<input className="admin-input" value={newPayment.name} onChange={event => setNewPayment({ ...newPayment, name: event.target.value })} /></label><label>Amount (KES)<input className="admin-input" type="number" min="1" value={newPayment.amount} onChange={event => setNewPayment({ ...newPayment, amount: event.target.value })} required /></label><button className="admin-primary">Save payment</button></form>}
    <div className="admin-toolbar ops-toolbar"><div className="ops-tab-group">{['All', 'Unclaimed', 'Matched', 'Ignored'].map(item => <button key={item} className={`admin-outline ${status === item ? 'selected' : ''}`} onClick={() => setStatus(item)}>{item}</button>)}</div><input className="admin-input" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search payments" /></div>
    <section className="admin-card admin-table-card ops-table-wrap"><table className="admin-table"><thead><tr><th>Receipt</th><th>Time</th><th>Name</th><th>Amount</th><th>Status</th><th>Sale</th><th>Actions</th></tr></thead><tbody>{visible.map(row => <tr key={row.id}><td>{row.code}</td><td>{row.time}</td><td>{row.name}</td><td>{money(row.amount)}</td><td><span className={`ops-status ${row.status.toLowerCase()}`}>{row.status}</span></td><td>{row.sale || '—'}</td><td>{row.status === 'Unclaimed' && <span className="ops-row-actions"><select className="admin-input" aria-label={`Choose sale for ${row.code}`} defaultValue="" onChange={event => { if (!event.target.value) return; update(rows.map(item => item.id === row.id ? { ...item, status: 'Matched', sale: event.target.value } : item)); }}><option value="">Attach to sale</option>{sales.map(sale => <option key={sale.id} value={sale.receiptNo}>{sale.receiptNo}</option>)}</select><button className="admin-link" onClick={() => update(rows.map(item => item.id === row.id ? { ...item, status: 'Ignored' } : item))}>Ignore</button></span>}</td></tr>)}</tbody></table>{visible.length === 0 && <p className="admin-muted">No payments match these filters.</p>}</section>
    <p className="ops-note">Payments arrive from Safaricom automatically. Unclaimed payments stay here until a manager attaches or ignores them.</p>
  </>;
}

function DiscountApprovals() {
  const [rows, setRows] = useState<DiscountRequest[]>(() => load('pos-discount-requests', seedDiscounts));
  const [pins, setPins] = useState<Record<number, string>>({});
  const [form, setForm] = useState({ sale: '', total: '', amount: '', reason: 'Regular customer' });
  const pending = rows.filter(row => row.status === 'Pending');
  const update = (next: DiscountRequest[]) => { setRows(next); store('pos-discount-requests', next); };
  const request = (event: FormEvent) => { event.preventDefault(); const amount = Number(form.amount); const total = Number(form.total); if (!amount || amount > total) return; const sale = form.sale || '#0064'; update([{ id: Date.now(), cashier: 'Alex Kimani', sale, total, amount, reason: form.reason, status: 'Pending' }, ...rows]); storeActivity('Discount requested', `${sale}, ${money(amount)} · ${form.reason}`); setForm({ sale: '', total: '', amount: '', reason: 'Regular customer' }); };
  return <>
    <AdminTitle title="Discount request and approval" />
    <section className="admin-card ops-approval-card"><h2>Cashier: request discount</h2><form className="ops-form-grid" onSubmit={request}><label>Sale number<input className="admin-input" value={form.sale} onChange={event => setForm({ ...form, sale: event.target.value })} placeholder="#0064" /></label><label>Sale total (KES)<input className="admin-input" type="number" min="1" value={form.total} onChange={event => setForm({ ...form, total: event.target.value })} required /></label><label>Discount amount (KES)<input className="admin-input" type="number" min="1" value={form.amount} onChange={event => setForm({ ...form, amount: event.target.value })} required /></label><label>Reason<select className="admin-input" value={form.reason} onChange={event => setForm({ ...form, reason: event.target.value })}><option>Regular customer</option><option>Damaged packaging</option><option>Other</option></select></label><button className="admin-primary">Send request</button></form></section>
    <section className="admin-card ops-approval-card"><h2>Manager: approve discount <span className="ops-count">{pending.length} pending</span></h2>{rows.length === 0 && <p className="admin-muted">No discount requests yet.</p>}{rows.map(row => <article className="ops-approval-row" key={row.id}><div><strong>{row.cashier} asks {money(row.amount)} off sale {row.sale}</strong><span>Total {money(row.total)} · Reason: {row.reason}</span><small>{row.status}</small></div>{row.status === 'Pending' && <div className="ops-row-actions"><label className="ops-pin-label">Manager PIN<input className="admin-input" type="password" maxLength={8} placeholder="PIN" value={pins[row.id] || ''} onChange={event => setPins({ ...pins, [row.id]: event.target.value })} /></label><button className="admin-primary" disabled={(pins[row.id] || '').length < 4} onClick={() => { update(rows.map(item => item.id === row.id ? { ...item, status: 'Approved' } : item)); storeActivity('Discount approved', `${row.sale}, ${money(row.amount)} for ${row.cashier}`); }}>Approve</button><button className="admin-outline" onClick={() => { update(rows.map(item => item.id === row.id ? { ...item, status: 'Rejected' } : item)); storeActivity('Discount rejected', `${row.sale}, ${money(row.amount)} for ${row.cashier}`); }}>Reject</button></div>}</article>)}</section>
    <p className="ops-note">Approval is saved with the sale and in the activity log. Managers can also apply a discount directly.</p>
  </>;
}

function SaleDetail({ sales, products, onProducts, onSales, notify }: { sales: Sale[]; products: Product[]; onProducts: (products: Product[]) => void; onSales: (sales: Sale[]) => void; notify: (message: string) => void }) {
  const [saleId, setSaleId] = useState<number | ''>(sales[0]?.id ?? '');
  const [reason, setReason] = useState('Customer returned item');
  const [refundMethod, setRefundMethod] = useState('Cash');
  const [returnStock, setReturnStock] = useState(true);
  const [refundQty, setRefundQty] = useState<Record<number, number>>({});
  const [refunded, setRefunded] = useState<Record<string, number>>(() => load('pos-refunded-quantities', {}));
  const sale = sales.find(item => item.id === saleId);
  const refundTotal = sale?.items.reduce((sum, item) => sum + item.unitPrice * (refundQty[item.id] || 0), 0) || 0;
  const voidSale = () => {
    if (!sale || sale.status !== 'completed') return;
    onSales(sales.map(item => item.id === sale.id ? { ...item, status: 'voided' } : item));
    onProducts(products.map(product => { const qty = sale.items.filter(item => item.productId === product.id).reduce((sum, item) => sum + item.quantity - (refunded[`${sale.id}-${item.id}`] || 0), 0); return qty ? { ...product, stock: product.stock + qty } : product; }));
    storeActivity('Sale voided', `${sale.receiptNo}, ${money(sale.total)} · ${reason}`); notify('Sale voided and stock restored');
  };
  const refundSale = () => {
    if (!sale || !refundTotal) { notify('Choose at least one item to refund'); return; }
    const nextRefunded = { ...refunded };
    sale.items.forEach(item => { nextRefunded[`${sale.id}-${item.id}`] = (refunded[`${sale.id}-${item.id}`] || 0) + (refundQty[item.id] || 0); });
    setRefunded(nextRefunded); store('pos-refunded-quantities', nextRefunded);
    const allReturned = sale.items.every(item => (nextRefunded[`${sale.id}-${item.id}`] || 0) >= item.quantity);
    onSales(sales.map(item => item.id === sale.id ? { ...item, status: allReturned ? 'refunded' : item.status } : item));
    if (returnStock) onProducts(products.map(product => { const qty = sale.items.filter(item => item.productId === product.id).reduce((sum, item) => sum + (refundQty[item.id] || 0), 0); return qty ? { ...product, stock: product.stock + qty } : product; }));
    const refunds = load<Record<number, { amount: number; method: string }>>('pos-refunds', {});
    refunds[sale.id] = { amount: (refunds[sale.id]?.amount || 0) + refundTotal, method: refundMethod };
    store('pos-refunds', refunds);
    storeActivity('Refund', `${sale.receiptNo}, ${money(refundTotal)} · ${reason}`); setRefundQty({}); notify(`Refund recorded: ${money(refundTotal)} (${refundMethod})`);
  };
  return <>
    <AdminTitle title="Sale detail: void and refund" right={<span className="ops-warning">Manager or admin only</span>} />
    <div className="admin-toolbar"><label className="ops-sale-picker">Sale<select className="admin-input" value={saleId} onChange={event => { setSaleId(Number(event.target.value)); setRefundQty({}); }}><option value="">Choose a sale</option>{sales.map(item => <option key={item.id} value={item.id}>{item.receiptNo} · {money(item.total)}</option>)}</select></label></div>
    {!sale ? <section className="admin-card"><p className="admin-muted">No sale selected.</p></section> : <>
      <section className="admin-card admin-table-card ops-table-wrap"><table className="admin-table"><thead><tr><th>Item</th><th>Qty sold</th><th>Refund qty</th><th>Amount</th></tr></thead><tbody>{sale.items.map(item => { const remaining = Math.max(0, item.quantity - (refunded[`${sale.id}-${item.id}`] || 0)); return <tr key={item.id}><td>{item.name}</td><td>{item.quantity}</td><td><input className="admin-input ops-qty" type="number" min="0" max={remaining} disabled={!remaining} value={refundQty[item.id] ?? 0} onChange={event => setRefundQty({ ...refundQty, [item.id]: Math.min(remaining, Math.max(0, Number(event.target.value))) })} /></td><td>{money(item.unitPrice * (refundQty[item.id] || 0))}</td></tr>; })}</tbody></table><div className="ops-sale-summary"><span>Paid: {sale.payments.map(payment => `${payment.method === 'mpesa' ? 'M-Pesa' : payment.method} ${money(payment.amount)}`).join(' · ')}</span><strong>Total {money(sale.total)} · {sale.status}</strong></div></section>
      <section className="admin-card ops-approval-card"><h2>Refund selected items</h2><div className="ops-form-grid"><label>Reason<select className="admin-input" value={reason} onChange={event => setReason(event.target.value)}><option>Customer returned item</option><option>Wrong item</option><option>Damaged</option></select></label><label>Refund method<select className="admin-input" value={refundMethod} onChange={event => setRefundMethod(event.target.value)}><option>Cash</option><option>M-Pesa (recorded manually)</option></select></label><label className="ops-check"><input type="checkbox" checked={returnStock} onChange={event => setReturnStock(event.target.checked)} /> Return items to stock</label><button className="admin-primary" disabled={sale.status !== 'completed' || !refundTotal} onClick={refundSale}>Refund {money(refundTotal)}</button></div></section>
      <section className="admin-card ops-approval-card ops-void-card"><div><h2>Void whole sale</h2><p className="admin-muted">For mistakes. Stock is restored and the sale is retained in the records.</p><label>Reason<select className="admin-input" value={reason} onChange={event => setReason(event.target.value)}><option>Cashier error</option><option>Customer cancelled</option><option>Other</option></select></label></div><button className="admin-danger" disabled={sale.status !== 'completed'} onClick={voidSale}>Void sale</button></section>
    </>}
  </>;
}

function Suppliers() {
  const [rows, setRows] = useState<Supplier[]>(() => load('pos-suppliers', seedSuppliers));
  const [form, setForm] = useState({ name: '', phone: '', email: '', pin: '' });
  const [editing, setEditing] = useState<number | null>(null);
  const saveRows = (next: Supplier[]) => { setRows(next); store('pos-suppliers', next); };
  const submit = (event: FormEvent) => { event.preventDefault(); if (!form.name.trim()) return; if (editing) saveRows(rows.map(row => row.id === editing ? { ...row, ...form } : row)); else saveRows([...rows, { ...form, id: Date.now(), products: 0 }]); setForm({ name: '', phone: '', email: '', pin: '' }); setEditing(null); };
  return <>
    <AdminTitle title="Suppliers" />
    <div className="admin-products-layout ops-supplier-grid"><section className="admin-card admin-table-card ops-table-wrap"><table className="admin-table"><thead><tr><th>Supplier</th><th>Phone</th><th>Products</th><th>Added by</th><th>Action</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><td>{row.name}</td><td>{row.phone}</td><td>{row.products}</td><td>Manager</td><td><button className="admin-link" onClick={() => { setEditing(row.id); setForm({ name: row.name, phone: row.phone, email: row.email, pin: row.pin }); }}>Edit</button><button className="admin-link ops-delete-link" onClick={() => saveRows(rows.filter(item => item.id !== row.id))}>Delete</button></td></tr>)}</tbody></table>{rows.length === 0 && <p className="admin-muted">No suppliers added.</p>}</section>
      <form className="admin-card admin-form" onSubmit={submit}><h2>{editing ? 'Edit supplier' : 'Add supplier'}</h2><label>Name<input className="admin-input" value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} required /></label><label>Phone<input className="admin-input" value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value })} /></label><label>Email (optional)<input className="admin-input" type="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} /></label><label>KRA PIN (optional)<input className="admin-input" value={form.pin} onChange={event => setForm({ ...form, pin: event.target.value })} /></label><button className="admin-primary full">Save supplier</button>{editing && <button type="button" className="admin-outline full" onClick={() => { setEditing(null); setForm({ name: '', phone: '', email: '', pin: '' }); }}>Cancel edit</button>}</form>
    </div>
  </>;
}

function ActivityLog() {
  const [rows] = useState<Activity[]>(() => load('pos-activity-log', seedActivity));
  const [user, setUser] = useState('All users');
  const [action, setAction] = useState('All actions');
  const visible = rows.filter(row => (user === 'All users' || row.role === user) && (action === 'All actions' || row.action === action));
  return <>
    <AdminTitle title="Activity log" />
    <div className="admin-toolbar ops-toolbar"><select className="admin-input" value={user} onChange={event => setUser(event.target.value)}><option>All users</option><option>Admin</option><option>Manager</option><option>Cashier</option></select><select className="admin-input" value={action} onChange={event => setAction(event.target.value)}><option>All actions</option>{[...new Set(rows.map(row => row.action))].map(item => <option key={item}>{item}</option>)}</select><select className="admin-input" defaultValue="Today"><option>Today</option><option>7 days</option><option>Custom</option></select></div>
    <section className="admin-card admin-table-card ops-table-wrap"><table className="admin-table"><thead><tr><th>Time</th><th>User</th><th>Role</th><th>Action</th><th>Details</th></tr></thead><tbody>{visible.map(row => <tr key={row.id}><td>{row.time}</td><td>{row.user}</td><td>{row.role}</td><td>{row.action}</td><td>{row.details}</td></tr>)}</tbody></table>{visible.length === 0 && <p className="admin-muted">No activity matches these filters.</p>}</section>
    <p className="ops-note">Entries are read-only and cannot be edited or deleted.</p>
  </>;
}

function Analytics({ sales, products }: { sales: Sale[]; products: Product[] }) {
  const [period, setPeriod] = useState<'Today' | '7 days' | '30 days'>('Today');
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - (period === 'Today' ? 0 : period === '7 days' ? 6 : 29));
  const complete = sales.filter(sale => (sale.status === 'completed' || sale.status === 'refunded') && new Date(sale.createdAt) >= start);
  const refunds = load<Record<number, { amount: number; method: string }>>('pos-refunds', {});
  const refundedQuantities = load<Record<string, number>>('pos-refunded-quantities', {});
  const payments = complete.flatMap(sale => sale.payments);
  const cash = Math.max(0, payments.filter(payment => payment.method === 'cash').reduce((sum, payment) => sum + payment.amount, 0) - Object.entries(refunds).filter(([, refund]) => refund.method === 'Cash').reduce((sum, [, refund]) => sum + refund.amount, 0));
  const mpesa = Math.max(0, payments.filter(payment => payment.method === 'mpesa').reduce((sum, payment) => sum + payment.amount, 0) - Object.entries(refunds).filter(([, refund]) => refund.method.startsWith('M-Pesa')).reduce((sum, [, refund]) => sum + refund.amount, 0));
  const sold = new Map<string, { qty: number; revenue: number; cost: number }>();
  complete.forEach(sale => sale.items.forEach(item => { const qty = Math.max(0, item.quantity - (refundedQuantities[`${sale.id}-${item.id}`] || 0)); if (!qty) return; const row = sold.get(item.name) || { qty: 0, revenue: 0, cost: 0 }; const product = products.find(p => p.id === item.productId); const netUnitPrice = sale.subtotal ? item.unitPrice * sale.total / sale.subtotal : 0; row.qty += qty; row.revenue += netUnitPrice * qty; row.cost += (product?.buyingPrice || 0) * qty; sold.set(item.name, row); }));
  const profit = [...sold.values()].reduce((sum, row) => sum + row.revenue - row.cost, 0);
  const revenue = cash + mpesa;
  const chartMax = Math.max(cash, mpesa, profit, 1);
  return <>
    <AdminTitle title="Analytics: cash, M-Pesa, profit" right={<button className="admin-outline" onClick={() => exportRows([...sold.entries()].map(([name, row]) => [name, row.qty, row.revenue, row.cost, row.revenue - row.cost]))}>Export CSV</button>} />
    <div className="admin-toolbar ops-toolbar"><div className="ops-tab-group">{(['Today', '7 days', '30 days'] as const).map(item => <button key={item} className={`admin-outline ${period === item ? 'selected' : ''}`} onClick={() => setPeriod(item)}>{item}</button>)}</div></div>
    <div className="admin-stat-grid"><Stat label="Cash" value={money(cash)} /><Stat label="M-Pesa" value={money(mpesa)} /><Stat label="Gross profit" value={money(profit)} /><Stat label="Profit margin" value={`${revenue ? Math.round(profit / revenue * 100) : 0}%`} /></div>
    <section className="admin-card ops-finance-chart"><h2>Cash vs M-Pesa vs profit</h2><div className="ops-finance-bars">{[['Cash', cash], ['M-Pesa', mpesa], ['Profit', profit]].map(([label, amount]) => <div className="ops-finance-bar" key={String(label)}><strong>{money(Number(amount))}</strong><i style={{ height: `${Math.max(3, Number(amount) / chartMax * 100)}%` }} /><span>{label}</span></div>)}</div></section>
    <section className="admin-card admin-table-card ops-table-wrap"><h2>Profit by product</h2><table className="admin-table"><thead><tr><th>Product</th><th>Sold</th><th>Revenue</th><th>Cost</th><th>Profit</th></tr></thead><tbody>{[...sold.entries()].map(([name, row]) => <tr key={name}><td>{name}</td><td>{row.qty}</td><td>{money(row.revenue)}</td><td>{money(row.cost)}</td><td>{money(row.revenue - row.cost)}</td></tr>)}</tbody></table>{sold.size === 0 && <p className="admin-muted">Complete a sale to see profit by product.</p>}</section>
    <p className="ops-note">Revenue excludes VAT, and refunds and discounts are subtracted. Profit is visible to the admin.</p>
  </>;
}

function Roles() {
  const [rows, setRows] = useState<RoleProfile[]>(() => load('pos-roles', seedRoles));
  const [selected, setSelected] = useState('Cashier');
  const [newRole, setNewRole] = useState('');
  const current = rows.find(row => row.name === selected) || rows[0];
  const update = (next: RoleProfile[]) => { setRows(next); store('pos-roles', next); };
  const toggle = (permission: string) => { if (!current || current.builtIn && current.name === 'Admin') return; update(rows.map(row => row.name !== current.name ? row : { ...row, permissions: row.permissions.includes(permission) ? row.permissions.filter(item => item !== permission) : [...row.permissions, permission] })); };
  return <>
    <AdminTitle title="Roles and permissions" />
    <div className="admin-products-layout ops-roles-layout"><section className="admin-card"><h2>Roles</h2>{rows.map(row => <button className={`ops-role-row ${selected === row.name ? 'active' : ''}`} key={row.name} onClick={() => setSelected(row.name)}><strong>{row.name}</strong><span>{row.builtIn ? row.name === 'Admin' ? 'Built in · full access' : `${row.users} users` : `${row.users} users`}</span></button>)}<form className="ops-create-role" onSubmit={event => { event.preventDefault(); const name = newRole.trim(); if (!name || rows.some(row => row.name.toLowerCase() === name.toLowerCase())) return; update([...rows, { name, users: 0, permissions: [] }]); setSelected(name); setNewRole(''); }}><input className="admin-input" value={newRole} onChange={event => setNewRole(event.target.value)} placeholder="New role name" /><button className="admin-primary">Create role</button></form></section>
      {current && <section className="admin-card"><div className="ops-role-heading"><h2>{current.name}: pages and actions</h2>{!current.builtIn && <button className="admin-danger" onClick={() => { const next = rows.filter(row => row.name !== current.name); update(next); setSelected(next[0]?.name || ''); }}>Delete role</button>}</div><div className="ops-permissions">{permissionOptions.map(permission => <label key={permission}><input type="checkbox" checked={current.permissions.includes(permission)} disabled={current.name === 'Admin'} onChange={() => toggle(permission)} />{permission}</label>)}</div><p className="ops-note">Tick what this role may open or do. Admin always has full access. A role cannot be given more than the person editing it has.</p><button className="admin-primary" onClick={() => { store('pos-roles', rows); }}>Save role</button></section>}
    </div>
  </>;
}

function SetupWizard({ notify, onProducts, onStaff, onTab, settings, onSettings }: { notify: (message: string) => void; onProducts: () => void; onStaff: () => void; onTab: (tab: Tab) => void; settings: SettingsData; onSettings: (settings: SettingsData) => void }) {
  const labels = ['Shop details', 'VAT and payments', 'Products', 'Suppliers', 'Roles and staff'];
  const [step, setStep] = useState(0);
  const [details, setDetails] = useState(() => load('pos-wizard', { shopName: settings.shopName, address: settings.address, phone: settings.phone, receiptFooter: settings.footer, vat: false, rate: '16', cash: true, mpesa: true, credit: false }));
  const finish = () => { store('pos-wizard', details); store('pos-setup-complete', true); onSettings({ ...settings, shopName: details.shopName.trim() || settings.shopName, address: details.address.trim(), phone: details.phone.trim(), footer: details.receiptFooter.trim() || settings.footer }); notify('Setup saved'); };
  return <>
    <AdminTitle title="Set up your shop" />
    <div className="ops-wizard-steps">{labels.map((label, index) => <div className={step === index ? 'active' : index < step ? 'done' : ''} key={label}><b>{index + 1}.</b> {label}</div>)}</div>
    <section className="admin-card ops-wizard-card">
      {step === 0 && <><h2>1. Shop details</h2><label>Shop name<input className="admin-input" value={details.shopName} onChange={event => setDetails({ ...details, shopName: event.target.value })} /></label><label>Address<input className="admin-input" value={details.address} onChange={event => setDetails({ ...details, address: event.target.value })} /></label><label>Phone<input className="admin-input" value={details.phone} onChange={event => setDetails({ ...details, phone: event.target.value })} /></label><label>Receipt footer<input className="admin-input" value={details.receiptFooter} onChange={event => setDetails({ ...details, receiptFooter: event.target.value })} /></label></>}
      {step === 1 && <><h2>2. VAT and payments</h2><label className="ops-check"><input type="checkbox" checked={details.vat} onChange={event => setDetails({ ...details, vat: event.target.checked })} /> Shop is VAT registered</label>{details.vat && <label>Default rate (%)<input className="admin-input" type="number" value={details.rate} onChange={event => setDetails({ ...details, rate: event.target.value })} /></label>}<div className="ops-check-list">{(['cash', 'mpesa', 'credit'] as const).map(method => <label className="ops-check" key={method}><input type="checkbox" checked={details[method]} onChange={event => setDetails({ ...details, [method]: event.target.checked })} />{method === 'mpesa' ? 'M-Pesa' : method === 'credit' ? 'Credit (tab)' : 'Cash'}</label>)}</div></>}
      {step === 2 && <><h2>3. Products</h2><p className="admin-muted">Import a CSV or add products from Products and stock.</p><button className="admin-outline" onClick={() => { store('pos-wizard', details); onProducts(); }}>Go to Products and stock</button></>}
      {step === 3 && <><h2>4. Suppliers</h2><p className="admin-muted">Add suppliers to keep stock purchases linked to your records.</p><button className="admin-outline" onClick={() => { store('pos-wizard', details); onTab('Suppliers'); }}>Go to Suppliers</button></>}
      {step === 4 && <><h2>5. Roles and staff</h2><p className="admin-muted">Set access for cashiers, supervisors and managers.</p><div className="ops-row-actions"><button className="admin-outline" onClick={() => { store('pos-wizard', details); onTab('Roles'); }}>Go to Roles</button><button className="admin-outline" onClick={() => { store('pos-wizard', details); onStaff(); }}>Go to Staff</button></div></>}
      <div className="ops-wizard-actions"><button className="admin-link" onClick={() => { store('pos-wizard', details); notify('Setup saved to finish later'); }}>Skip for now</button><span>{step > 0 && <button className="admin-outline" onClick={() => setStep(value => value - 1)}>Back</button>}<button className="admin-primary" onClick={() => step === labels.length - 1 ? finish() : setStep(value => value + 1)}>{step === labels.length - 1 ? 'Finish setup' : 'Next'}</button></span></div>
    </section>
  </>;
}

function CashierShift({ sales, notify }: { sales: Sale[]; notify: (message: string) => void }) {
  const [shift, setShift] = useState<Shift>(() => load('pos-shift', { opened: false, openingCash: 0 }));
  const [opening, setOpening] = useState(String(shift.openingCash));
  const [counted, setCounted] = useState('');
  const shiftSales = sales.filter(sale => sale.status === 'completed' && (!shift.openedAt || sale.createdAt >= shift.openedAt));
  const cashSales = shiftSales.flatMap(sale => sale.payments).filter(payment => payment.method === 'cash').reduce((sum, payment) => sum + payment.amount, 0);
  const mpesaSales = shiftSales.flatMap(sale => sale.payments).filter(payment => payment.method === 'mpesa').reduce((sum, payment) => sum + payment.amount, 0);
  const expected = shift.openingCash + cashSales;
  const start = (event: FormEvent) => { event.preventDefault(); const next: Shift = { opened: true, openingCash: Number(opening) || 0, openedAt: new Date().toISOString() }; setShift(next); store('pos-shift', next); notify('Shift opened'); };
  const close = () => { const next: Shift = { ...shift, opened: false, closedAt: new Date().toISOString(), countedCash: Number(counted) || 0 }; setShift(next); store('pos-shift', next); storeActivity('Shift closed', `Counted ${money(Number(counted) || 0)} · difference ${money((Number(counted) || 0) - expected)}`); notify('Shift closed'); };
  return <>
    <AdminTitle title={shift.opened ? 'Close cashier shift' : 'Open shift'} right={<span className={`ops-status ${shift.opened ? 'matched' : 'ignored'}`}>{shift.opened ? 'Shift open' : 'Shift closed'}</span>} />
    {!shift.opened ? <form className="admin-card ops-shift-card" onSubmit={start}><h2>Open shift</h2><p className="admin-muted">Sales cannot be made until a shift is open.</p><label>Cashier: Alex Kimani</label><label>Opening cash in drawer (KES)<input className="admin-input" type="number" min="0" value={opening} onChange={event => setOpening(event.target.value)} /></label><button className="admin-primary">Start shift</button></form> : <>
      <section className="admin-card ops-shift-card"><h2>Close shift</h2><dl className="ops-shift-totals"><dt>Opening cash</dt><dd>{money(shift.openingCash)}</dd><dt>Cash sales</dt><dd>{money(cashSales)}</dd><dt>M-Pesa sales (not in drawer)</dt><dd>{money(mpesaSales)}</dd><dt>Expected cash</dt><dd>{money(expected)}</dd></dl><label>Counted cash (KES)<input className="admin-input" type="number" min="0" value={counted} onChange={event => setCounted(event.target.value)} /></label>{counted && <p className="ops-difference">Difference: {money(Number(counted) - expected)}</p>}<button className="admin-primary" onClick={close}>Close shift</button></section>
    </>}
  </>;
}

function Stat({ label, value }: { label: string; value: string }) { return <section className="admin-card admin-stat"><span>{label}</span><strong>{value}</strong></section>; }
function storeActivity(action: string, details: string) {
  const rows = load<Activity[]>('pos-activity-log', seedActivity);
  store('pos-activity-log', [{ id: Date.now(), time: new Date().toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', hour12: false }), user: 'Sam Manager', role: 'Manager', action, details }, ...rows]);
}
function exportRows(rows: unknown[][]) {
  const csv = ['Product,Sold,Revenue,Cost,Profit', ...rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(','))].join('\n');
  const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); link.download = 'soko-analytics.csv'; link.click(); URL.revokeObjectURL(link.href);
}
