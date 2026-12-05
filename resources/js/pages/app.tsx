import { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import SalePage from './cashier/SalePage';
import ReceiptPage from './cashier/ReceiptPage';
import type { ExpiryLot, Product, Sale } from '../types/types';
import type { StaffMember } from './admin/types';

export default function App() {
  const { products, productsAsOf, categories, expiryLots, staff } = usePage<{ products?: Product[]; productsAsOf?: string; categories?: string[]; expiryLots?: ExpiryLot[]; staff?: StaffMember[] }>().props;
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);

  if (completedSale) return <ReceiptPage sale={completedSale} onNewSale={() => setCompletedSale(null)} />;
  return <SalePage initialProducts={products} initialProductsAsOf={productsAsOf} initialCategories={categories} initialExpiryLots={expiryLots} initialStaff={staff} onLogout={() => router.post('/logout')} onComplete={setCompletedSale} />;
}


