import { Minus, Plus, ShoppingBag } from 'lucide-react';
import type { CartItem } from '../types';
import { money } from '../data/products';

interface CartPanelProps {
  cart: CartItem[]; selected: number | null; subtotal: number; discount: number; total: number;
  onSelect: (id: number) => void; onQuantity: (id: number, delta: number) => void;
  onRemove: (id: number) => void; onDiscount: () => void; onHold: () => void;
  onClear: () => void; onPay: () => void; canRequestDiscount?: boolean; canHold?: boolean;
}

export default function CartPanel({ cart, selected, subtotal, discount, total, onSelect, onQuantity, onRemove, onDiscount, onHold, onClear, onPay, canRequestDiscount = true, canHold = true }: CartPanelProps) {
  return <aside className="cart-panel">
    <h2 className="cart-heading">Current sale</h2>
    <div className="cart-lines">{cart.length === 0 ? <div className="empty-cart"><div className="empty-cart-icon"><ShoppingBag size={21}/></div><strong>Your sale is ready</strong><span>Search or select a product<br/>to add it to the cart.</span></div> : cart.map(item => <div key={item.productId} className={`cart-line ${selected === item.productId ? 'line-selected' : ''}`} onClick={() => onSelect(item.productId)}>
      <div className="line-details"><strong>{item.name}</strong><span>{money(item.unitPrice)}</span></div>
      <div className="quantity-control"><button onClick={event => { event.stopPropagation(); if (item.quantity === 1) onRemove(item.productId); else onQuantity(item.productId, -1); }} aria-label={`Decrease ${item.name}`}><Minus size={16}/></button><span>{item.quantity}{item.unitType && item.unitType !== 'piece' ? ` × ${item.unitQuantity ?? 1} ${item.unitType}` : ''}</span><button onClick={event => { event.stopPropagation(); onQuantity(item.productId, 1); }} aria-label={`Increase ${item.name}`}><Plus size={16}/></button></div>
      <strong className="line-total">{money(item.unitPrice * item.quantity)}</strong>
    </div>)}</div>
    <div className="cart-bottom">
      <div className="totals">
        <div className="total-row"><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
        <div className="total-row discount-row"><span>Discount</span>{canRequestDiscount ? (discount > 0 ? <button className="discount-value" onClick={onDiscount}>−{money(discount)}</button> : <button className="add-discount" onClick={onDiscount}>Add</button>) : <span>{discount > 0 ? `−${money(discount)}` : '—'}</span>}</div>
        <div className="total-row grand-total-row"><span>Total</span><strong>{money(total)}</strong></div>
      </div>
      <div className="cart-actions">{canHold && <button className="secondary" onClick={onHold} disabled={!cart.length}>Hold</button>}<button className="secondary" onClick={onClear} disabled={!cart.length}>Clear</button></div>
      <button className="primary pay-button" onClick={onPay} disabled={!cart.length}>Pay {money(total)}</button>
    </div>
  </aside>;
}
