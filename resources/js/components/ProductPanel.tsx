import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ScanBarcode, X } from 'lucide-react';
import type { KeyboardEvent, RefObject } from 'react';
import type { ExpiryLot, Product } from '../types';
import { money } from '../data/products';

interface ProductPanelProps {
  filtered: Product[]; categories: string[]; category: string; search: string; selected: number | null; view: 'sale' | 'available' | 'low-stock' | 'almost-expiry'; expiryLots: ExpiryLot[]; onViewChange: (view: 'available' | 'almost-expiry') => void;
  searchRef: RefObject<HTMLInputElement | null>; onCategory: (category: string) => void;
  onSearch: (value: string) => void; onSearchKey: (event: KeyboardEvent<HTMLInputElement>) => void;
  onAdd: (product: Product) => void; onClearSearch: () => void;
  onBarcode: (value: string) => void; onScanError: (message: string) => void;
}

type BarcodeDetectorLike = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> };
type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

export function CameraScanner({ onDetected, onClose, onError }: { onDetected: (value: string) => void; onClose: () => void; onError: (message: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const callbacks = useRef({ onDetected, onClose, onError });
  useEffect(() => { callbacks.current = { onDetected, onClose, onError }; }, [onDetected, onClose, onError]);
  useEffect(() => {
    let stopped = false;
    let frame = 0;
    let stream: MediaStream | undefined;
    const setup = async () => {
      const Detector = (window as Window & { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
      if (!Detector) { callbacks.current.onError('Camera barcode scanning is not supported by this browser. Use a USB scanner or type the barcode.'); callbacks.current.onClose(); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (stopped || !videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        const detector = new Detector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'] });
        const scan = async () => {
          if (stopped || !videoRef.current) return;
          try {
            const results = await detector.detect(videoRef.current);
            if (results[0]?.rawValue) { callbacks.current.onDetected(results[0].rawValue); callbacks.current.onClose(); return; }
          } catch { /* keep scanning while the camera adjusts */ }
          if (!stopped) frame = requestAnimationFrame(scan);
        };
        frame = requestAnimationFrame(scan);
      } catch {
        callbacks.current.onError('Could not open the camera. Allow camera access or use a USB scanner.');
        callbacks.current.onClose();
      }
    };
    void setup();
    return () => { stopped = true; cancelAnimationFrame(frame); stream?.getTracks().forEach(track => track.stop()); };
  }, []);

  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><section className="payment-modal" role="dialog" aria-modal="true" aria-label="Scan barcode"><div className="modal-head"><h2>Scan barcode</h2><button className="held-outline" onClick={onClose}>Close</button></div><video ref={videoRef} style={{ width: '100%', maxHeight: '60vh', marginTop: 16, background: '#111', borderRadius: 8 }} playsInline muted/><p className="muted">Hold the barcode inside the camera view.</p></section></div>;
}

const ProductTile = memo(function ProductTile({ product, selected, onAdd }: { product: Product; selected: boolean; onAdd: (product: Product) => void }) {
  return <button className={`product-card ${product.stock <= product.reorderLevel ? 'low-stock' : ''} ${selected ? 'selected' : ''}`} onClick={() => onAdd(product)}><div className="product-info"><div className="product-name">{product.name}</div><div className="product-bottom"><strong>{money(product.sellingPrice)}</strong>{product.stock <= product.reorderLevel ? <span className="stock-warning">Low stock: {product.stock} products</span> : <span className="stock-count">Stock {product.stock} products</span>}</div><small>{product.unitQuantity ?? 1} {product.unitType ?? 'piece'} each</small></div></button>;
});

const VirtualizedProductGrid = memo(function VirtualizedProductGrid({ filtered, selected, onAdd }: { filtered: Product[]; selected: number | null; onAdd: (product: Product) => void }) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [windowed, setWindowed] = useState({ start: 0, end: 100, top: 0, bottom: 0, gap: 12 });
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const element = gridRef.current;
        if (!element) return;
        const columnCount = Math.max(1, getComputedStyle(element).gridTemplateColumns.split(' ').length);
        const style = getComputedStyle(element);
        const rowHeight = (element.querySelector('.product-card')?.getBoundingClientRect().height ?? 105) + (Number.parseFloat(style.rowGap) || 12);
        const totalRows = Math.ceil(filtered.length / columnCount);
        const visibleRows = Math.ceil(window.innerHeight / rowHeight) + 4;
        const firstVisibleRow = Math.floor(Math.max(0, -element.getBoundingClientRect().top) / rowHeight);
        const startRow = Math.min(Math.max(0, firstVisibleRow - 2), Math.max(0, totalRows - visibleRows));
        const endRow = Math.min(totalRows, startRow + visibleRows);
        const gap = Number.parseFloat(style.rowGap) || 12;
        const next = { start: startRow * columnCount, end: endRow * columnCount, top: startRow * rowHeight, bottom: Math.max(0, totalRows - endRow) * rowHeight, gap };
        setWindowed(current => current.start === next.start && current.end === next.end && current.top === next.top && current.bottom === next.bottom && current.gap === next.gap ? current : next);
      });
    };
    const resizeObserver = new ResizeObserver(update);
    resizeObserver.observe(grid);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    return () => { cancelAnimationFrame(frame); resizeObserver.disconnect(); window.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, [filtered]);
  const visible = useMemo(() => filtered.slice(windowed.start, windowed.end), [filtered, windowed.start, windowed.end]);
  return <div className="product-grid" ref={gridRef}>
    {windowed.top > 0 && <div aria-hidden="true" style={{ gridColumn: '1 / -1', height: Math.max(0, windowed.top - windowed.gap) }} />}
    {visible.map(product => <ProductTile key={product.id} product={product} selected={selected === product.id} onAdd={onAdd} />)}
    {windowed.bottom > 0 && <div aria-hidden="true" style={{ gridColumn: '1 / -1', height: Math.max(0, windowed.bottom - windowed.gap) }} />}
  </div>;
});

function ProductPanel({ filtered, categories, category, search, selected, view, expiryLots, onViewChange, searchRef, onCategory, onSearch, onSearchKey, onAdd, onClearSearch, onBarcode, onScanError }: ProductPanelProps) {
  const [scanning, setScanning] = useState(false);
  const [page, setPage] = useState(1);
  const [expiryOrder, setExpiryOrder] = useState<'shortest' | 'longest'>('shortest');
  const pageSize = 20;
  const hasSearch = search.trim().length > 0;
  const showProducts = view !== 'sale' || hasSearch;
  const filteredExpiryLots = useMemo(() => expiryLots
    .filter(lot => `${lot.product.name} ${lot.product.sku ?? ''} ${lot.product.barcode ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((left, right) => expiryOrder === 'shortest'
      ? left.expiryDate.localeCompare(right.expiryDate)
      : right.expiryDate.localeCompare(left.expiryDate)), [expiryLots, expiryOrder, search]);
  const resultCount = view === 'almost-expiry' ? filteredExpiryLots.length : filtered.length;
  const pageCount = Math.max(1, Math.ceil(resultCount / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleProducts = useMemo(() => filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize), [filtered, currentPage]);
  const visibleExpiryLots = useMemo(() => filteredExpiryLots.slice((currentPage - 1) * pageSize, currentPage * pageSize), [filteredExpiryLots, currentPage]);
  useEffect(() => { setPage(1); }, [category, search, filtered.length, filteredExpiryLots.length, view]);
  const handleDetected = (value: string) => { setScanning(false); onBarcode(value); };
  const closeScanner = () => setScanning(false);
  const reportScanError = (message: string) => onScanError(message);
  return <section className="product-panel">
    <label className="sr-only" htmlFor="product-search">Search or scan barcode</label>
    <div className="search-wrap"><input id="product-search" ref={searchRef} value={search} onChange={event => onSearch(event.target.value)} onKeyDown={onSearchKey} placeholder="Search product or scan barcode" aria-label="Search product or scan barcode"/><button type="button" className="scan-barcode-button" onClick={() => setScanning(true)} aria-label="Scan barcode with camera" title="Scan barcode with camera"><ScanBarcode size={18}/><span>Scan barcode</span></button>{search && <button className="clear-search" onClick={onClearSearch} aria-label="Clear search"><X size={16}/></button>}</div>
    {(view === 'available' || view === 'almost-expiry') && <nav className="sale-catalog-tabs" aria-label="Available products views"><button type="button" className={view === 'available' ? 'active' : ''} onClick={() => onViewChange('available')}>Available products</button><button type="button" className={view === 'almost-expiry' ? 'active' : ''} onClick={() => onViewChange('almost-expiry')}>Almost expiry</button></nav>}
    {view === 'available' && <div className="catalog-toolbar"><div className="category-tabs">{categories.map(item => <button key={item} className={`category-tab ${category === item ? 'active' : ''}`} onClick={() => onCategory(item)}>{item}</button>)}</div></div>}
    {view === 'almost-expiry' && <div className="expiry-sort-control"><span>Sort expiry</span><select className="admin-input" value={expiryOrder} onChange={event => setExpiryOrder(event.target.value as 'shortest' | 'longest')}><option value="shortest">Shortest time remaining</option><option value="longest">Longest time remaining</option></select></div>}
    {!showProducts && <div className="sale-search-hint"><strong>Find a product to add to the sale</strong><span>Search by name, SKU, or barcode, or scan a product.</span></div>}
    {view === 'almost-expiry' && filteredExpiryLots.length > 0 && <><div className="sale-results-heading">Products expiring in the next 30 days<span>{filteredExpiryLots.length} batches</span></div><div className="expiry-lots-list">{visibleExpiryLots.map(lot => <button key={lot.id} className="expiry-lot-row" onClick={() => onAdd(lot.product)}><span><strong>{lot.product.name}</strong><small>{lot.product.sku || lot.product.barcode || 'No product code'}</small></span><span>Expires {new Date(`${lot.expiryDate}T00:00:00`).toLocaleDateString('en-KE')}<small>{lot.daysRemaining === 0 ? 'Expires today' : `${lot.daysRemaining} days remaining`}</small></span><span>{lot.quantityRemaining} left<small>In this batch</small></span><strong>{money(lot.product.sellingPrice)}</strong></button>)}</div></>}
    {view !== 'almost-expiry' && showProducts && filtered.length > 0 && <><div className="sale-results-heading">{view === 'available' ? 'Available products' : view === 'low-stock' ? 'Products at or below reorder level' : 'Search results'}<span>{filtered.length} products</span></div><VirtualizedProductGrid filtered={visibleProducts} selected={selected} onAdd={onAdd} /></>}
    {showProducts && resultCount === 0 && <div className="empty-products"><strong>{view === 'low-stock' ? 'No products are low on stock' : view === 'almost-expiry' ? 'No products are approaching expiry' : 'No products found'}</strong><span>{view === 'low-stock' ? 'All active products are above their reorder levels.' : view === 'almost-expiry' ? 'No stocked batches expire within the next 30 days.' : 'Try another name, SKU, or barcode.'}</span></div>}
    {showProducts && resultCount > pageSize && <nav className="product-pagination" aria-label="Product pages">
      <span>Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, resultCount)} of {resultCount}</span>
      <div><button type="button" className="admin-outline" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</button><span>Page {currentPage} of {pageCount}</span><button type="button" className="admin-outline" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Next</button></div>
    </nav>}
    {scanning && <CameraScanner onDetected={handleDetected} onClose={closeScanner} onError={reportScanError}/>}
  </section>;
}

export default memo(ProductPanel);
