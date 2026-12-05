'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useShop } from '@/context/ShopContext';
import { formatIDR, PRODUCTS, Product } from '@/data/products';
import { api } from '@/services/api';

const ORDER_STATUSES = [
  { value: 'pending_payment', label: 'Menunggu Pembayaran' },
  { value: 'paid', label: 'Lunas' },
  { value: 'processing', label: 'Sedang Dikemas' },
  { value: 'shipped', label: 'Dalam Pengiriman' },
  { value: 'delivered', label: 'Selesai' },
  { value: 'cancelled', label: 'Dibatalkan' },
];

export default function AdminDashboardPage() {
  const router = useRouter();
  const {
    currentUser,
    userOrders,
    updateOrderStatus,
    setIsAuthModalOpen,
    showToast,
  } = useShop();

  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [tab, setTab] = useState<'orders' | 'products'>('orders');

  useEffect(() => {
    api.products
      .list({ limit: 50 })
      .then((res) => {
        if (res.success && res.products?.length > 0) {
          setProducts(res.products);
        }
      })
      .catch(() => {});
  }, []);

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="p-8 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] neo-shadow space-y-4">
          <span className="material-symbols-outlined text-4xl text-[#674ba7] dark:text-[#d0bcff]">
            admin_panel_settings
          </span>
          <h1 className="font-headline text-2xl font-bold">
            Admin Dashboard MayurienShop
          </h1>
          <p className="text-sm text-[#494551] dark:text-[#cbc4d1]">
            Silakan masuk menggunakan akun dengan role <strong>admin</strong> untuk mengakses halaman ini.
          </p>
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(true)}
            className="neo-btn px-6 py-3 rounded-xl bg-[#674ba7] text-white font-headline font-bold text-sm border-2 border-[#1c1b1b] neo-shadow cursor-pointer"
          >
            Masuk sebagai Admin
          </button>
        </div>
      </div>
    );
  }

  if (
    currentUser.role !== 'admin' &&
    currentUser.role !== 'super_admin' &&
    currentUser.tier?.toLowerCase() !== 'super admin'
  ) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="p-8 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] neo-shadow space-y-4">
          <span className="material-symbols-outlined text-4xl text-[#9b3e64]">
            lock
          </span>
          <h1 className="font-headline text-2xl font-bold">Akses Ditolak</h1>
          <p className="text-sm text-[#494551] dark:text-[#cbc4d1]">
            Akun <strong>{currentUser.email}</strong> memiliki role{' '}
            <span className="px-2 py-0.5 rounded bg-[#eaddff] text-[#22055d] font-bold">
              {currentUser.role}
            </span>
            . Hanya role <strong>admin</strong> yang dapat mengelola pesanan dan stok.
          </p>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="neo-btn px-6 py-3 rounded-xl bg-[#ffe081] text-[#231b00] font-headline font-bold text-sm border-2 border-[#1c1b1b] neo-shadow cursor-pointer"
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  const handleStockAdjust = async (product: Product, delta: number) => {
    const nextStock = Math.max(0, product.stock + delta);
    const res = await api.products.updateStock(product.id, nextStock);
    if (res.success) {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, stock: nextStock } : p))
      );
      showToast('Stok Diperbarui', `${product.shortTitle}: ${nextStock} pcs`);
    } else {
      showToast('Gagal Update Stok', res.message || 'Coba lagi.', 'warning');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b-2 border-[#1c1b1b]/15 dark:border-[#484554]">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ffd9e3] text-[#3e0020] border-2 border-[#1c1b1b] text-xs font-bold mb-2">
            🛡️ Admin Panel (Supabase RBAC)
          </span>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold">
            Dashboard Pengelola Toko
          </h1>
          <p className="text-xs sm:text-sm text-[#494551] dark:text-[#cbc4d1]">
            Login sebagai <strong>{currentUser.fullName}</strong> ({currentUser.email})
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`neo-btn px-4 py-2 rounded-xl border-2 border-[#1c1b1b] font-headline font-bold text-xs cursor-pointer ${
              tab === 'orders'
                ? 'bg-[#674ba7] text-white neo-shadow-sm'
                : 'bg-white dark:bg-[#25242d]'
            }`}
          >
            Pesanan ({userOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('products')}
            className={`neo-btn px-4 py-2 rounded-xl border-2 border-[#1c1b1b] font-headline font-bold text-xs cursor-pointer ${
              tab === 'products'
                ? 'bg-[#674ba7] text-white neo-shadow-sm'
                : 'bg-white dark:bg-[#25242d]'
            }`}
          >
            Stok Produk ({products.length})
          </button>
        </div>
      </div>

      {tab === 'orders' ? (
        <div className="space-y-4">
          {userOrders.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] text-center text-sm text-[#494551] dark:text-[#cbc4d1]">
              Belum ada pesanan masuk di Supabase.
            </div>
          ) : (
            userOrders.map((ord) => (
              <div
                key={ord.orderId}
                className="p-5 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <strong className="font-headline text-base text-[#674ba7] dark:text-[#d0bcff]">
                      {ord.orderId}
                    </strong>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#ffe081] text-[#231b00] border border-[#1c1b1b] text-xs font-bold">
                      {ord.status || 'paid'}
                    </span>
                    <span className="text-xs text-[#494551] dark:text-[#cbc4d1]">
                      Resi: {ord.trackingNumber}
                    </span>
                  </div>
                  <p className="text-xs font-semibold">
                    Penerima: {ord.customer?.fullName} ({ord.customer?.phone})
                  </p>
                  <p className="text-xs text-[#494551] dark:text-[#cbc4d1]">
                    {ord.items.length} item · Total:{' '}
                    <strong className="text-[#1c1b1b] dark:text-[#f5f3f7]">
                      {formatIDR(ord.grandTotal)}
                    </strong>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold">Status:</label>
                  <select
                    value={ord.status || 'paid'}
                    onChange={(e) => updateOrderStatus(ord.orderId, e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] text-xs font-bold cursor-pointer"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((prod) => (
            <div
              key={prod.id}
              className="p-4 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm flex items-center gap-3.5"
            >
              <img
                src={prod.imageUrl}
                alt={prod.shortTitle}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-xl object-cover border border-[#1c1b1b]"
              />
              <div className="flex-1 min-w-0">
                <h3 className="font-headline font-bold text-sm truncate">
                  {prod.shortTitle}
                </h3>
                <p className="text-xs font-bold text-[#674ba7] dark:text-[#d0bcff]">
                  {formatIDR(prod.price)}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => handleStockAdjust(prod, -1)}
                    className="w-7 h-7 rounded-lg bg-[#f0eded] dark:bg-[#353440] border border-[#1c1b1b] font-bold text-xs cursor-pointer"
                  >
                    -
                  </button>
                  <span className="text-xs font-extrabold tabular-nums px-1">
                    Stok: {prod.stock}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleStockAdjust(prod, 1)}
                    className="w-7 h-7 rounded-lg bg-[#eaddff] text-[#22055d] border border-[#1c1b1b] font-bold text-xs cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
