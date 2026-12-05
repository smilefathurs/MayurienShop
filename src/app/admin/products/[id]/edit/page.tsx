'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AdminProductForm } from '@/components/AdminProductForm';
import { PRODUCTS, Product } from '@/data/products';
import { api } from '@/services/api';

export default function AdminEditProductPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const productId = params?.id || '';

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!productId) {
      setLoading(false);
      return;
    }

    api.products
      .getBySlug(productId)
      .then((res) => {
        if (res.success && res.product) {
          setProduct(res.product);
        } else {
          const fallback = PRODUCTS.find(
            (p) => p.id === productId || p.slug === productId
          );
          if (fallback) setProduct(fallback);
        }
      })
      .catch(() => {
        const fallback = PRODUCTS.find(
          (p) => p.id === productId || p.slug === productId
        );
        if (fallback) setProduct(fallback);
      })
      .finally(() => setLoading(false));
  }, [productId]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-3">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#eaddff] border-2 border-[#1c1b1b] flex items-center justify-center animate-pulse">
          <span className="material-symbols-outlined text-2xl text-[#674ba7]">
            inventory_2
          </span>
        </div>
        <p className="font-headline font-bold text-sm">Memuat data produk...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="p-8 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] neo-shadow space-y-4">
          <h1 className="font-headline text-xl font-bold">
            Produk Tidak Ditemukan
          </h1>
          <p className="text-xs text-[#494551] dark:text-[#cbc4d1]">
            Produk dengan ID <code>{productId}</code> tidak ditemukan di database.
          </p>
          <button
            type="button"
            onClick={() => router.push('/admin')}
            className="neo-btn px-5 py-2.5 rounded-xl bg-[#674ba7] text-white font-headline font-bold text-xs border-2 border-[#1c1b1b] cursor-pointer"
          >
            Kembali ke Dashboard Admin
          </button>
        </div>
      </div>
    );
  }

  return <AdminProductForm mode="edit" initialProduct={product} />;
}
