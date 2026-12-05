'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useShop } from '@/context/ShopContext';
import { CATEGORIES, formatIDR, Product } from '@/data/products';
import { api } from '@/services/api';

interface AdminProductFormProps {
  initialProduct?: Product | null;
  mode: 'create' | 'edit';
}

export const AdminProductForm: React.FC<AdminProductFormProps> = ({
  initialProduct,
  mode,
}) => {
  const router = useRouter();
  const { currentUser, setIsAuthModalOpen, showToast } = useShop();

  const [isSubmitting, setIsSubmitting] = useState(false);

  const [title, setTitle] = useState(initialProduct?.title || '');
  const [shortTitle, setShortTitle] = useState(initialProduct?.shortTitle || '');
  const [categorySlug, setCategorySlug] = useState(
    initialProduct?.categorySlug || CATEGORIES[0].slug
  );
  const [shortSubtitle, setShortSubtitle] = useState(
    initialProduct?.shortSubtitle || ''
  );
  const [price, setPrice] = useState(
    initialProduct ? String(initialProduct.price) : '50000'
  );
  const [compareAtPrice, setCompareAtPrice] = useState(
    initialProduct?.compareAtPrice ? String(initialProduct.compareAtPrice) : ''
  );
  const [stock, setStock] = useState(
    initialProduct ? String(initialProduct.stock) : '20'
  );
  const [stockNote, setStockNote] = useState(initialProduct?.stockNote || '');
  const [badgeText, setBadgeText] = useState(
    initialProduct?.badgeText || (mode === 'create' ? 'Baru!' : '')
  );
  const [badgeStyle, setBadgeStyle] = useState<
    'discount' | 'trending' | 'bestseller' | 'promo' | 'new' | 'limited'
  >(initialProduct?.badgeStyle || 'new');
  const [imageUrl, setImageUrl] = useState(
    initialProduct?.imageUrl || CATEGORIES[0].imageUrl
  );
  const [description, setDescription] = useState(
    initialProduct?.description || ''
  );
  const [highlightsText, setHighlightsText] = useState(
    initialProduct?.highlights?.join('\n') || ''
  );
  const [variantsText, setVariantsText] = useState(
    initialProduct?.colorVariants?.map((v) => v.label).join(', ') || 'Standard'
  );
  const [layoutText, setLayoutText] = useState(
    initialProduct?.layoutVariants?.join(', ') || ''
  );
  const [isTrending, setIsTrending] = useState(
    Boolean(initialProduct?.isTrending)
  );
  const [isNewArrival, setIsNewArrival] = useState(
    initialProduct ? Boolean(initialProduct.isNewArrival) : true
  );
  const [isPreOrder, setIsPreOrder] = useState(
    Boolean(initialProduct?.isPreOrder)
  );

  useEffect(() => {
    if (!initialProduct) return;
    setTitle(initialProduct.title);
    setShortTitle(initialProduct.shortTitle);
    setCategorySlug(initialProduct.categorySlug);
    setShortSubtitle(initialProduct.shortSubtitle || '');
    setPrice(String(initialProduct.price));
    setCompareAtPrice(
      initialProduct.compareAtPrice ? String(initialProduct.compareAtPrice) : ''
    );
    setStock(String(initialProduct.stock));
    setStockNote(initialProduct.stockNote || '');
    setBadgeText(initialProduct.badgeText || '');
    setBadgeStyle(initialProduct.badgeStyle || 'new');
    setImageUrl(initialProduct.imageUrl);
    setDescription(initialProduct.description);
    setHighlightsText(initialProduct.highlights?.join('\n') || '');
    setVariantsText(
      initialProduct.colorVariants?.map((v) => v.label).join(', ') || 'Standard'
    );
    setLayoutText(initialProduct.layoutVariants?.join(', ') || '');
    setIsTrending(Boolean(initialProduct.isTrending));
    setIsNewArrival(Boolean(initialProduct.isNewArrival));
    setIsPreOrder(Boolean(initialProduct.isPreOrder));
  }, [initialProduct]);

  const isAdminUser =
    currentUser &&
    (currentUser.role === 'admin' ||
      currentUser.role === 'super_admin' ||
      currentUser.tier?.toLowerCase() === 'super admin');

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="p-8 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] neo-shadow space-y-4">
          <span className="material-symbols-outlined text-4xl text-[#674ba7] dark:text-[#d0bcff]">
            admin_panel_settings
          </span>
          <h1 className="font-headline text-2xl font-bold">
            Login Admin Diperlukan
          </h1>
          <p className="text-sm text-[#494551] dark:text-[#cbc4d1]">
            Silakan masuk menggunakan akun <strong>admin</strong> untuk mengelola produk.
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

  if (!isAdminUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="p-8 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] neo-shadow space-y-4">
          <span className="material-symbols-outlined text-4xl text-[#9b3e64]">
            lock
          </span>
          <h1 className="font-headline text-2xl font-bold">Akses Ditolak</h1>
          <p className="text-sm text-[#494551] dark:text-[#cbc4d1]">
            Halaman ini hanya dapat diakses oleh role <strong>admin</strong>.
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const cat =
        CATEGORIES.find((c) => c.slug === categorySlug) || CATEGORIES[0];

      const highlights = highlightsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const colorVariants = variantsText
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
        .map((label, idx) => ({
          id: `var-${idx}-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          label,
        }));

      const layoutVariants = layoutText
        .split(',')
        .map((l) => l.trim())
        .filter(Boolean);

      const finalImage = imageUrl.trim() || cat.imageUrl;

      const payload: Partial<Product> = {
        title: title.trim(),
        shortTitle: shortTitle.trim() || title.trim(),
        categorySlug,
        categoryLabel: cat.catalogLabel.toUpperCase(),
        shortSubtitle: shortSubtitle.trim(),
        price: Number(price) || 0,
        compareAtPrice: compareAtPrice ? Number(compareAtPrice) : undefined,
        stock: Number(stock) || 0,
        stockNote: stockNote.trim() || undefined,
        badgeText: badgeText.trim() || undefined,
        badgeStyle,
        imageUrl: finalImage,
        gallery:
          initialProduct?.gallery && initialProduct.gallery.length > 0
            ? initialProduct.gallery
            : [{ url: finalImage, alt: shortTitle.trim() || title.trim() }],
        description:
          description.trim() ||
          'Produk stationery estetik pilihan MayurienShop.',
        highlights,
        colorVariants:
          colorVariants.length > 0
            ? colorVariants
            : [{ id: 'std', label: 'Standard' }],
        layoutVariants: layoutVariants.length > 0 ? layoutVariants : undefined,
        isTrending,
        isNewArrival,
        isPreOrder,
      };

      if (mode === 'edit' && initialProduct) {
        const res = await api.products.update(initialProduct.id, payload);
        if (res.success) {
          showToast(
            'Produk Diperbarui ✨',
            payload.shortTitle || initialProduct.shortTitle
          );
          router.push('/admin');
        } else {
          showToast(
            'Gagal Update Produk',
            res.message || 'Periksa kembali data.',
            'warning'
          );
        }
      } else {
        const res = await api.products.create(payload);
        if (res.success) {
          showToast(
            'Produk Ditambahkan 🎉',
            payload.shortTitle || 'Produk baru tersimpan.'
          );
          router.push('/admin');
        } else {
          showToast(
            'Gagal Tambah Produk',
            res.message || 'Periksa kembali data.',
            'warning'
          );
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b-2 border-[#1c1b1b]/15 dark:border-[#484554]">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => router.push('/admin')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#674ba7] dark:text-[#d0bcff] hover:underline cursor-pointer mb-1"
          >
            <span className="material-symbols-outlined text-base">arrow_back</span>
            Kembali ke Dashboard Admin
          </button>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-[#1c1b1b] dark:text-[#f5f3f7]">
            {mode === 'create'
              ? 'Tambah Produk Baru'
              : `Edit Produk: ${initialProduct?.shortTitle || ''}`}
          </h1>
          <p className="text-xs sm:text-sm text-[#494551] dark:text-[#cbc4d1]">
            {mode === 'create'
              ? 'Lengkapi detail produk agar tampil menarik di katalog MayurienShop.'
              : 'Perbarui informasi produk, harga, stok, dan varian di Supabase.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {mode === 'edit' && initialProduct?.slug && (
            <a
              href={`/product/${initialProduct.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="neo-btn px-4 py-2.5 rounded-xl bg-[#ffe081] text-[#231b00] border-2 border-[#1c1b1b] neo-shadow-sm text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">storefront</span>
              Lihat Halaman Produk
              <span className="material-symbols-outlined text-sm">open_in_new</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => router.push('/admin')}
            className="neo-btn px-4 py-2.5 rounded-xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-bold cursor-pointer"
          >
            Batal
          </button>
        </div>
      </div>

      {/* Form Grid */}
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* Left Column (8 Cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Card 1: Informasi Produk */}
          <section className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-4">
            <h2 className="font-headline font-bold text-lg flex items-center gap-2">
              <span className="material-symbols-outlined text-[#674ba7] dark:text-[#d0bcff]">
                inventory_2
              </span>
              Informasi Utama Produk
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1.5">
                  Judul Lengkap Produk *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Pastel Cloud Daily Planner 2025 (Hardcover)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Nama Singkat (untuk Kartu Katalog) *
                </label>
                <input
                  type="text"
                  required
                  value={shortTitle}
                  onChange={(e) => setShortTitle(e.target.value)}
                  placeholder="Contoh: Pastel Cloud Daily Planner"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Kategori Produk *
                </label>
                <select
                  value={categorySlug}
                  onChange={(e) => setCategorySlug(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-bold cursor-pointer"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1.5">
                  Subjudul Singkat (Highlight 1 Baris)
                </label>
                <input
                  type="text"
                  value={shortSubtitle}
                  onChange={(e) => setShortSubtitle(e.target.value)}
                  placeholder="Contoh: Hardcover, 192 hal, kertas 100 gsm"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1.5">
                  Deskripsi Lengkap *
                </label>
                <textarea
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan bahan, keunggulan, ukuran, dan pengalaman pemakaian produk..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1.5">
                  Poin Keunggulan (1 baris = 1 poin)
                </label>
                <textarea
                  rows={3}
                  value={highlightsText}
                  onChange={(e) => setHighlightsText(e.target.value)}
                  placeholder={'Kertas tebal 100 GSM anti tembus\nBonus 2 lembar stiker lucu'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold"
                />
              </div>
            </div>
          </section>

          {/* Card 2: Harga, Stok & Varian */}
          <section className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-4">
            <h2 className="font-headline font-bold text-lg flex items-center gap-2">
              <span className="material-symbols-outlined text-[#9b3e64] dark:text-[#fe8eb7]">
                sell
              </span>
              Harga, Stok &amp; Varian
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Harga Jual (Rp) *
                </label>
                <input
                  type="number"
                  required
                  min={1000}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Harga Coret (Opsional)
                </label>
                <input
                  type="number"
                  min={0}
                  value={compareAtPrice}
                  onChange={(e) => setCompareAtPrice(e.target.value)}
                  placeholder="Contoh: 85000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Stok Tersedia *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Badge Promo
                </label>
                <input
                  type="text"
                  value={badgeText}
                  onChange={(e) => setBadgeText(e.target.value)}
                  placeholder="Contoh: Baru!, Diskon 20%"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Style Badge
                </label>
                <select
                  value={badgeStyle}
                  onChange={(e) => setBadgeStyle(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-bold cursor-pointer"
                >
                  <option value="new">Baru (Pink)</option>
                  <option value="bestseller">Terlaris (Kuning)</option>
                  <option value="promo">Promo (Soft Pink)</option>
                  <option value="discount">Diskon</option>
                  <option value="trending">Trending</option>
                  <option value="limited">Limited</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Catatan Stok
                </label>
                <input
                  type="text"
                  value={stockNote}
                  onChange={(e) => setStockNote(e.target.value)}
                  placeholder="Contoh: Sisa 6 pcs!"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-bold mb-1.5">
                  Varian Warna / Model (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={variantsText}
                  onChange={(e) => setVariantsText(e.target.value)}
                  placeholder="Contoh: Lilac Cloud, Butter Yellow, Baby Blue"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-bold mb-1.5">
                  Varian Tipe / Ukuran (Opsional, pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={layoutText}
                  onChange={(e) => setLayoutText(e.target.value)}
                  placeholder="Contoh: Grid (A5), Dotted (A5), Lined"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Column (4 Cols): Image Preview + Flags + Submit */}
        <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-28">
          <section className="p-5 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-4">
            <h2 className="font-headline font-bold text-base">Foto Produk</h2>

            <div className="aspect-square rounded-2xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] overflow-hidden flex items-center justify-center">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={shortTitle || 'Preview'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xs text-[#494551]">Belum ada gambar</span>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">
                URL Gambar Utama *
              </label>
              <input
                type="url"
                required
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold"
              />
            </div>

            {/* Live Price Preview */}
            <div className="p-3 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b]/20 flex items-center justify-between text-xs">
              <span className="font-bold">Preview Harga:</span>
              <span className="font-headline text-base font-bold text-[#674ba7] dark:text-[#d0bcff] tabular-nums">
                {formatIDR(Number(price) || 0)}
              </span>
            </div>
          </section>

          <section className="p-5 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-3">
            <h2 className="font-headline font-bold text-base">Pengaturan Etalase</h2>

            <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={isTrending}
                onChange={(e) => setIsTrending(e.target.checked)}
                className="w-4 h-4 accent-[#674ba7]"
              />
              Tampilkan di Section Trending
            </label>

            <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={isNewArrival}
                onChange={(e) => setIsNewArrival(e.target.checked)}
                className="w-4 h-4 accent-[#674ba7]"
              />
              Tandai sebagai Produk Terbaru (New Arrival)
            </label>

            <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={isPreOrder}
                onChange={(e) => setIsPreOrder(e.target.checked)}
                className="w-4 h-4 accent-[#674ba7]"
              />
              Produk Pre-Order (PO)
            </label>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="neo-btn w-full py-3.5 rounded-2xl bg-[#674ba7] dark:bg-[#d0bcff] text-white dark:text-[#22055d] font-headline font-bold text-sm border-2 border-[#1c1b1b] neo-shadow flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-lg">save</span>
                {isSubmitting
                  ? 'Menyimpan...'
                  : mode === 'create'
                  ? 'Simpan & Terbitkan Produk'
                  : 'Simpan Perubahan Produk'}
              </button>
            </div>
          </section>
        </div>
      </form>
    </div>
  );
};
