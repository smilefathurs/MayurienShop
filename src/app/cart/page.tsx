import type { Metadata } from 'next';
import { CartPage } from '@/components/CartPage';

export const metadata: Metadata = {
  title: 'Keranjang Belanja — MayurienShop',
  description: 'Cek keranjang belanja dan gunakan kode voucher favoritmu di MayurienShop.',
};

export default function Cart() {
  return <CartPage />;
}
