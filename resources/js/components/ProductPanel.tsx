import { ScanBarcode, X } from 'lucide-react';
import type { KeyboardEvent, RefObject } from 'react';
import type { Product } from '../types';
import { categories, money } from '../data/products';

interface ProductPanelProps {
  filtered: Product[]; category: string; search: string; selected: number | null;
  searchRef: RefObject<HTMLInputElement | null>; onCategory: (category: string) => void;
  onSearch: (value: string) => void; onSearchKey: (event: KeyboardEvent<HTMLInputElement>) => void;
  onAdd: (product: Product) => void; onClearSearch: () => void;
}

export default function ProductPanel({ filtered, category, search, selected, searchRef, onCategory, onSearch, onSearchKey, onAdd, onClearSearch }: ProductPanelProps) {
  return <section className="product-panel">
    <label className="sr-only" htmlFor="product-search">Search or scan barcode</label>
    <div className="search-wrap"><input id="product-search" ref={searchRef} value={search} onChange={event => onSearch(event.target.value)} onKeyDown={onSearchKey} placeholder="Search product or scan barcode" aria-label="Search product or scan barcode"/><button type="button" className="scan-barcode-button" onClick={() => searchRef.current?.focus()} aria-label="Scan barcode" title="Scan barcode"><ScanBarcode size={18}/><span>Scan barcode</span></button>{search && <button className="clear-search" onClick={onClearSearch} aria-label="Clear search"><X size={16}/></button>}</div>
    <div className="catalog-toolbar"><div className="category-tabs">{categories.map(item => <button key={item} className={`category-tab ${category === item ? 'active' : ''}`} onClick={() => onCategory(item)}>{item}</button>)}</div></div>
    <div className="product-grid">{filtered.map(product => <button key={product.id} className={`product-card ${selected === product.id ? 'selected' : ''}`} onClick={() => onAdd(product)}><div className="product-info"><div className="product-name">{product.name}</div><div className="product-bottom"><strong>{money(product.sellingPrice)}</strong>{product.stock <= product.reorderLevel ? <span className="stock-warning">Low stock: {product.stock}</span> : <span className="stock-count">Stock {product.stock}</span>}</div></div></button>)}</div>
    {filtered.length === 0 && <div className="empty-products"><strong>No products found</strong><span>Try another name, SKU, or barcode.</span></div>}
  </section>;
}
