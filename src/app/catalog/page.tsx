import type { Metadata } from 'next';
import { CatalogPage } from '@/components/CatalogPage';

export const metadata: Metadata = {
  title: 'Katalog Produk — MayurienShop',
  description: 'Jelajahi koleksi lengkap stationery estetik, notebook, gel pen, washi tape, dan desk decor dari MayurienShop.',
};

export default function Catalog() {
  return <CatalogPage />;
}
