import { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import SalePage from './cashier/SalePage';
import ReceiptPage from './cashier/ReceiptPage';
import type { Product, Sale } from '../types/types';
import type { StaffMember } from './admin/types';

export default function App() {
  const { products, staff } = usePage<{ products?: Product[]; staff?: StaffMember[] }>().props;
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);

  if (completedSale) return <ReceiptPage sale={completedSale} onNewSale={() => setCompletedSale(null)} />;
  return <SalePage initialProducts={products} initialStaff={staff} onLogout={() => router.post('/logout')} onComplete={setCompletedSale} />;
}


