import type { Metadata } from 'next';
import { CheckoutPage } from '@/components/CheckoutPage';

export const metadata: Metadata = {
  title: 'Checkout — MayurienShop',
  description: 'Selesaikan pengiriman dan pembayaran pesanan stationery favoritmu.',
};

export default function Checkout() {
  return <CheckoutPage />;
}
