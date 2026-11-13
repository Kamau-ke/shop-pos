import { useState } from 'react';
import LoginPage from './LoginPage';
import SalePage from './SalePage';
import ReceiptPage from './ReceiptPage';
import type { Sale } from '../types/types';

export default function App() {
  const [signedIn, setSignedIn] = useState(false);
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);

  if (!signedIn) return <LoginPage onSignIn={() => setSignedIn(true)} />;
  if (completedSale) return <ReceiptPage sale={completedSale} onNewSale={() => setCompletedSale(null)} />;
  return <SalePage onLogout={() => setSignedIn(false)} onComplete={setCompletedSale} />;
}


