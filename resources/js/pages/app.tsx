import { useState } from 'react';
import { router } from '@inertiajs/react';
import SalePage from './SalePage';
import ReceiptPage from './ReceiptPage';
import type { Sale } from '../types/types';

export default function App() {
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);

  if (completedSale) return <ReceiptPage sale={completedSale} onNewSale={() => setCompletedSale(null)} />;
  return <SalePage onLogout={() => router.post('/logout')} onComplete={setCompletedSale} />;
}


