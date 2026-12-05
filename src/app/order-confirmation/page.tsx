import type { Metadata } from 'next';
import { OrderConfirmationPage } from '@/components/OrderConfirmationPage';

export const metadata: Metadata = {
  title: 'Pesanan Berhasil — MayurienShop',
  description: 'Terima kasih telah berbelanja di MayurienShop! Cek detail dan resi pengirimanmu.',
};

export default function OrderConfirmation() {
  return <OrderConfirmationPage />;
}
