import { useEffect, useRef, useState } from 'react';
import { ScanBarcode, X } from 'lucide-react';
import type { KeyboardEvent, RefObject } from 'react';
import type { Product } from '../types';
import { categories, money } from '../data/products';

interface ProductPanelProps {
  filtered: Product[]; category: string; search: string; selected: number | null;
  searchRef: RefObject<HTMLInputElement | null>; onCategory: (category: string) => void;
  onSearch: (value: string) => void; onSearchKey: (event: KeyboardEvent<HTMLInputElement>) => void;
  onAdd: (product: Product) => void; onClearSearch: () => void;
  onBarcode: (value: string) => void; onScanError: (message: string) => void;
}

type BarcodeDetectorLike = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> };
type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

function CameraScanner({ onDetected, onClose, onError }: { onDetected: (value: string) => void; onClose: () => void; onError: (message: string) => void }) {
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

export default function ProductPanel({ filtered, category, search, selected, searchRef, onCategory, onSearch, onSearchKey, onAdd, onClearSearch, onBarcode, onScanError }: ProductPanelProps) {
  const [scanning, setScanning] = useState(false);
  const handleDetected = (value: string) => { setScanning(false); onBarcode(value); };
  const closeScanner = () => setScanning(false);
  const reportScanError = (message: string) => onScanError(message);
  return <section className="product-panel">
    <label className="sr-only" htmlFor="product-search">Search or scan barcode</label>
    <div className="search-wrap"><input id="product-search" ref={searchRef} value={search} onChange={event => onSearch(event.target.value)} onKeyDown={onSearchKey} placeholder="Search product or scan barcode" aria-label="Search product or scan barcode"/><button type="button" className="scan-barcode-button" onClick={() => setScanning(true)} aria-label="Scan barcode with camera" title="Scan barcode with camera"><ScanBarcode size={18}/><span>Scan barcode</span></button>{search && <button className="clear-search" onClick={onClearSearch} aria-label="Clear search"><X size={16}/></button>}</div>
    <div className="catalog-toolbar"><div className="category-tabs">{categories.map(item => <button key={item} className={`category-tab ${category === item ? 'active' : ''}`} onClick={() => onCategory(item)}>{item}</button>)}</div></div>
    <div className="product-grid">{filtered.map(product => <button key={product.id} className={`product-card ${product.stock <= product.reorderLevel ? 'low-stock' : ''} ${selected === product.id ? 'selected' : ''}`} onClick={() => onAdd(product)}><div className="product-info"><div className="product-name">{product.name}</div><div className="product-bottom"><strong>{money(product.sellingPrice)}</strong>{product.stock <= product.reorderLevel ? <span className="stock-warning">Low stock: {product.stock} products</span> : <span className="stock-count">Stock {product.stock} products</span>}</div><small>{product.unitQuantity ?? 1} {product.unitType ?? 'piece'} each</small></div></button>)}</div>
    {filtered.length === 0 && <div className="empty-products"><strong>No products found</strong><span>Try another name, SKU, or barcode.</span></div>}
    {scanning && <CameraScanner onDetected={handleDetected} onClose={closeScanner} onError={reportScanError}/>}
  </section>;
}
