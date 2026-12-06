'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useShop } from '@/context/ShopContext';
import { CATEGORIES, CategoryInfo, formatIDR, Product } from '@/data/products';
import { compressImageFile, formatFileSize } from '@/lib/imageCompression';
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
  const submitActionRef = useRef<'back' | 'stay'>('back');
  const submitStatusOverrideRef = useRef<'draft' | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const catFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isCompressingImages, setIsCompressingImages] = useState(false);
  const [compressionSummary, setCompressionSummary] = useState<string | null>(null);
  const [isCompressingCatImage, setIsCompressingCatImage] = useState(false);
  const [catCompressionSummary, setCatCompressionSummary] = useState<string | null>(null);
  const [isGeneratingDesc, setIsGeneratingDesc] = useState(false);

  const [categoriesList, setCategoriesList] = useState<CategoryInfo[]>(CATEGORIES);
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [isCreatingCat, setIsCreatingCat] = useState(false);
  const [newCatForm, setNewCatForm] = useState({
    title: '',
    slug: '',
    subtitle: '',
    imageUrl: '',
  });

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
  const buildGalleryList = (prod?: Product | null): string[] => {
    if (!prod) return [CATEGORIES[0].imageUrl];
    const urls: string[] = [];
    if (prod.imageUrl) urls.push(prod.imageUrl);
    if (Array.isArray(prod.gallery)) {
      for (const g of prod.gallery) {
        if (g?.url && !urls.includes(g.url)) urls.push(g.url);
      }
    }
    return urls.length > 0 ? urls : [CATEGORIES[0].imageUrl];
  };
  const [galleryImages, setGalleryImages] = useState<string[]>(() =>
    buildGalleryList(initialProduct)
  );
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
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
  const [status, setStatus] = useState<'published' | 'draft' | 'trash'>(
    initialProduct?.status || 'published'
  );

  useEffect(() => {
    api.categories
      .list()
      .then((res) => {
        if (res.success && Array.isArray(res.categories)) {
          const valid = res.categories.filter((c) => c.slug !== 'all');
          if (valid.length > 0) {
            setCategoriesList(valid);
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatForm.title.trim()) return;
    setIsCreatingCat(true);
    try {
      const res = await api.categories.create({
        title: newCatForm.title.trim(),
        slug: newCatForm.slug.trim() || undefined,
        subtitle: newCatForm.subtitle.trim() || undefined,
        imageUrl: newCatForm.imageUrl.trim() || undefined,
      });
      if (res.success && res.category) {
        const created = res.category;
        setCategoriesList((prev) =>
          prev.some((c) => c.slug === created.slug) ? prev : [...prev, created]
        );
        setCategorySlug(created.slug);
        setNewCatForm({ title: '', slug: '', subtitle: '', imageUrl: '' });
        setCatCompressionSummary(null);
        setIsCatModalOpen(false);
        showToast('Kategori Ditambahkan ✅', created.title);
      } else {
        showToast('Gagal Membuat Kategori', res.message || 'Coba lagi.', 'warning');
      }
    } finally {
      setIsCreatingCat(false);
    }
  };

  const handleCategoryImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = Array.from(e.target.files || []).find((f) =>
      f.type.startsWith('image/')
    );
    if (!file) return;

    setIsCompressingCatImage(true);
    setCatCompressionSummary(null);

    try {
      const result = await compressImageFile(file, {
        maxDimension: 1200,
        quality: 0.8,
      });
      setNewCatForm((prev) => ({ ...prev, imageUrl: result.dataUrl }));
      const summary = `Dikompres: ${formatFileSize(
        result.originalBytes
      )} → ${formatFileSize(result.compressedBytes)}`;
      setCatCompressionSummary(summary);
      showToast('Gambar Kategori Terkompres ✅', summary);
    } catch (err: any) {
      showToast(
        'Gagal Upload Gambar',
        err?.message || 'Pastikan file gambar valid.',
        'warning'
      );
    } finally {
      setIsCompressingCatImage(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((f) =>
      f.type.startsWith('image/')
    );
    if (files.length === 0) return;

    setIsCompressingImages(true);
    setCompressionSummary(null);

    try {
      const results = await Promise.all(
        files.map((file) =>
          compressImageFile(file, { maxDimension: 1200, quality: 0.8 })
        )
      );

      const newDataUrls = results.map((r) => r.dataUrl);
      const totalOriginal = results.reduce((acc, r) => acc + r.originalBytes, 0);
      const totalCompressed = results.reduce((acc, r) => acc + r.compressedBytes, 0);

      const isDefaultPlaceholderOnly =
        mode === 'create' &&
        galleryImages.length === 1 &&
        galleryImages[0] === CATEGORIES[0].imageUrl;

      let nextGallery: string[];
      let nextActiveIdx: number;

      if (isDefaultPlaceholderOnly || !imageUrl.trim()) {
        nextGallery = newDataUrls;
        setImageUrl(newDataUrls[0]);
        nextActiveIdx = 0;
      } else {
        const merged = [...galleryImages];
        const firstAddedIdx = merged.length;
        for (const url of newDataUrls) {
          if (!merged.includes(url)) merged.push(url);
        }
        nextGallery = merged;
        nextActiveIdx = Math.min(firstAddedIdx, merged.length - 1);
      }

      setGalleryImages(nextGallery);
      setActiveImageIdx(nextActiveIdx);

      const summary = `${results.length} gambar dikompres: ${formatFileSize(
        totalOriginal
      )} → ${formatFileSize(totalCompressed)}`;
      setCompressionSummary(summary);
      showToast('Gambar Siap & Terkompres ✅', summary);
    } catch (err: any) {
      showToast(
        'Gagal Upload Gambar',
        err?.message || 'Pastikan file gambar valid.',
        'warning'
      );
    } finally {
      setIsCompressingImages(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleGenerateDescription = async () => {
    const productName = title.trim() || shortTitle.trim();
    if (productName.length < 2) {
      showToast(
        'Nama Produk Masih Kosong',
        'Isi Judul atau Nama Singkat produk terlebih dahulu sebelum generate deskripsi.',
        'warning'
      );
      return;
    }

    setIsGeneratingDesc(true);
    try {
      const cat =
        categoriesList.find((c) => c.slug === categorySlug) ||
        categoriesList[0] ||
        CATEGORIES[0];

      const highlights = highlightsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const colorVariants = variantsText
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
      const layoutVariants = layoutText
        .split(',')
        .map((l) => l.trim())
        .filter(Boolean);

      let token = '';
      try {
        token = localStorage.getItem('mayurien_token') || '';
      } catch {
        // ignore
      }

      const res = await fetch('/api/admin/ai/generate-description', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: title.trim() || undefined,
          shortTitle: shortTitle.trim() || undefined,
          categoryTitle: cat?.title,
          shortSubtitle: shortSubtitle.trim() || undefined,
          price: price ? Number(price) : undefined,
          compareAtPrice: compareAtPrice ? Number(compareAtPrice) : undefined,
          stock: stock ? Number(stock) : undefined,
          stockNote: stockNote.trim() || undefined,
          badgeText: badgeText.trim() || undefined,
          colorVariants: colorVariants.length > 0 ? colorVariants : undefined,
          layoutVariants: layoutVariants.length > 0 ? layoutVariants : undefined,
          highlights: highlights.length > 0 ? highlights : undefined,
          isTrending,
          isNewArrival,
          isPreOrder,
        }),
      });

      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.description) {
        setDescription(data.description);
        showToast(
          'Deskripsi AI Siap ✨',
          'Deskripsi otomatis berhasil dibuat berdasarkan data produk.'
        );
      } else {
        showToast(
          'Gagal Generate Deskripsi',
          data?.message || 'Silakan coba lagi.',
          'warning'
        );
      }
    } catch {
      showToast(
        'Koneksi Gagal',
        'Tidak dapat menghubungi layanan AI.',
        'warning'
      );
    } finally {
      setIsGeneratingDesc(false);
    }
  };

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
    setGalleryImages(buildGalleryList(initialProduct));
    setActiveImageIdx(0);
    setDescription(initialProduct.description);
    setHighlightsText(initialProduct.highlights?.join('\n') || '');
    setVariantsText(
      initialProduct.colorVariants?.map((v) => v.label).join(', ') || 'Standard'
    );
    setLayoutText(initialProduct.layoutVariants?.join(', ') || '');
    setIsTrending(Boolean(initialProduct.isTrending));
    setIsNewArrival(Boolean(initialProduct.isNewArrival));
    setIsPreOrder(Boolean(initialProduct.isPreOrder));
    setStatus(initialProduct.status || 'published');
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
        categoriesList.find((c) => c.slug === categorySlug) || categoriesList[0] || CATEGORIES[0];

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

      const finalImage = imageUrl.trim() || galleryImages[0] || cat.imageUrl;
      const mergedGallery = Array.from(
        new Set([finalImage, ...galleryImages.filter(Boolean)])
      ).map((url, idx) => ({
        url,
        alt: `${shortTitle.trim() || title.trim()} - Gambar ${idx + 1}`,
      }));

      const effectiveStatus = submitStatusOverrideRef.current ?? status;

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
        gallery: mergedGallery,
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
        status: effectiveStatus,
      };

      if (mode === 'edit' && initialProduct) {
        const res = await api.products.update(initialProduct.id, payload);
        if (res.success) {
          showToast(
            effectiveStatus === 'draft' ? 'Produk Disimpan sebagai Draft 📝' : 'Produk Diperbarui ✨',
            payload.shortTitle || initialProduct.shortTitle
          );
          if (submitActionRef.current === 'stay') {
            router.refresh();
          } else {
            router.push('/admin?tab=products');
          }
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
            effectiveStatus === 'draft' ? 'Draft Produk Tersimpan 📝' : 'Produk Ditambahkan 🎉',
            payload.shortTitle || 'Produk baru tersimpan.'
          );
          router.push('/admin?tab=products');
        } else {
          showToast(
            'Gagal Tambah Produk',
            res.message || 'Periksa kembali data.',
            'warning'
          );
        }
      }
    } finally {
      submitStatusOverrideRef.current = null;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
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
            onClick={() => router.push('/admin?tab=products')}
            className="neo-btn px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500 text-white border-2 border-[#1c1b1b] neo-shadow-sm text-xs font-bold cursor-pointer"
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
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-bold">
                    Kategori Produk *
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsCatModalOpen(true)}
                    className="px-2 py-0.5 rounded-lg bg-[#eaddff] text-[#22055d] border border-[#1c1b1b] text-[10px] font-bold flex items-center gap-0.5 cursor-pointer hover:bg-[#d0bcff] transition-colors"
                  >
                    <span className="material-symbols-outlined text-xs">add</span>
                    Kategori Baru
                  </button>
                </div>
                <select
                  value={categorySlug}
                  onChange={(e) => setCategorySlug(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-bold cursor-pointer"
                >
                  {categoriesList.map((c) => (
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
                <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                  <label className="block text-xs font-bold">
                    Deskripsi Lengkap *
                  </label>
                  <button
                    type="button"
                    disabled={isGeneratingDesc}
                    onClick={handleGenerateDescription}
                    className="neo-btn px-3 py-1 rounded-xl bg-[#eaddff] hover:bg-[#d0bcff] text-[#22055d] border border-[#1c1b1b] text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    <span className="material-symbols-outlined text-sm">
                      {isGeneratingDesc ? 'hourglass_top' : 'auto_awesome'}
                    </span>
                    {isGeneratingDesc
                      ? 'Membuat deskripsi...'
                      : 'Generate Deskripsi AI'}
                  </button>
                </div>
                <textarea
                  rows={5}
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
            <div className="flex items-center justify-between">
              <h2 className="font-headline font-bold text-base">
                Foto Produk ({galleryImages.length})
              </h2>
              {galleryImages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsPreviewModalOpen(true)}
                  className="text-xs font-bold text-[#674ba7] dark:text-[#d0bcff] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm">zoom_in</span>
                  Preview Besar
                </button>
              )}
            </div>

            {/* Main Preview Container with Left/Right Controls */}
            <div className="relative aspect-square rounded-2xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] overflow-hidden flex items-center justify-center group">
              {galleryImages[activeImageIdx] || imageUrl ? (
                <img
                  src={galleryImages[activeImageIdx] || imageUrl}
                  alt={`${shortTitle || 'Preview'} - ${activeImageIdx + 1}`}
                  referrerPolicy="no-referrer"
                  onClick={() => setIsPreviewModalOpen(true)}
                  className="w-full h-full object-cover cursor-zoom-in"
                />
              ) : (
                <span className="text-xs text-[#494551]">Belum ada gambar</span>
              )}

              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx((prev) =>
                        prev === 0 ? galleryImages.length - 1 : prev - 1
                      )
                    }
                    aria-label="Gambar sebelumnya"
                    className="neo-btn absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 dark:bg-[#25242d]/90 text-[#1c1b1b] dark:text-[#f5f3f7] border-2 border-[#1c1b1b] neo-shadow-sm flex items-center justify-center cursor-pointer hover:bg-[#eaddff]"
                  >
                    <span className="material-symbols-outlined text-xl">chevron_left</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx((prev) =>
                        prev === galleryImages.length - 1 ? 0 : prev + 1
                      )
                    }
                    aria-label="Gambar berikutnya"
                    className="neo-btn absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 dark:bg-[#25242d]/90 text-[#1c1b1b] dark:text-[#f5f3f7] border-2 border-[#1c1b1b] neo-shadow-sm flex items-center justify-center cursor-pointer hover:bg-[#eaddff]"
                  >
                    <span className="material-symbols-outlined text-xl">chevron_right</span>
                  </button>
                </>
              )}

              {galleryImages.length > 0 && (
                <span className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#1c1b1b]/80 text-white text-[11px] font-bold tabular-nums">
                  {activeImageIdx + 1} / {galleryImages.length}
                </span>
              )}
              <button
                type="button"
                onClick={() => setIsPreviewModalOpen(true)}
                aria-label="Buka preview gambar"
                className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-lg bg-white/90 dark:bg-[#1b1a22]/90 border border-[#1c1b1b] flex items-center justify-center cursor-pointer hover:bg-[#eaddff]"
              >
                <span className="material-symbols-outlined text-base">fullscreen</span>
              </button>
            </div>

            {/* All Thumbnails Grid */}
            {galleryImages.length > 0 && (
              <div className="space-y-1.5">
                <span className="block text-[11px] font-bold text-[#494551] dark:text-[#cbc4d1]">
                  Semua Gambar Produk (klik thumbnail untuk preview):
                </span>
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                  {galleryImages.map((img, idx) => {
                    const isSelected = activeImageIdx === idx;
                    return (
                      <div key={`${img}-${idx}`} className="relative group/thumb">
                        <button
                          type="button"
                          onClick={() => setActiveImageIdx(idx)}
                          className={`w-full aspect-square rounded-xl overflow-hidden border-2 cursor-pointer transition-all ${
                            isSelected
                              ? 'border-[#674ba7] dark:border-[#d0bcff] ring-2 ring-[#674ba7]/40'
                              : 'border-[#1c1b1b]/40 dark:border-[#484554] opacity-75 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={img}
                            alt={`Thumbnail ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                        {galleryImages.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = galleryImages.filter((_, i) => i !== idx);
                              setGalleryImages(next);
                              if (idx === 0 && next[0]) setImageUrl(next[0]);
                              setActiveImageIdx((prev) =>
                                prev >= next.length ? Math.max(0, next.length - 1) : prev
                              );
                            }}
                            aria-label={`Hapus gambar ${idx + 1}`}
                            title="Hapus gambar ini"
                            className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white border border-[#1c1b1b] text-[10px] font-bold flex items-center justify-center opacity-0 group-hover/thumb:opacity-100 transition-opacity cursor-pointer"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Upload Gambar dari Perangkat (Auto Kompres) */}
            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={isCompressingImages}
                onClick={() => fileInputRef.current?.click()}
                className="neo-btn w-full py-2.5 px-3 rounded-xl bg-[#eaddff] text-[#22055d] border-2 border-dashed border-[#674ba7] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:bg-[#d0bcff] disabled:opacity-50 transition-colors"
              >
                <span className="material-symbols-outlined text-base">
                  {isCompressingImages ? 'hourglass_top' : 'cloud_upload'}
                </span>
                {isCompressingImages
                  ? 'Mengompres gambar...'
                  : 'Upload Gambar dari Perangkat (Auto Kompres)'}
              </button>
              {compressionSummary && (
                <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">compress</span>
                  {compressionSummary}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-bold">
                  URL Gambar Utama *
                </label>
                {activeImageIdx > 0 && galleryImages[activeImageIdx] && (
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = galleryImages[activeImageIdx];
                      const reordered = [
                        chosen,
                        ...galleryImages.filter((_, i) => i !== activeImageIdx),
                      ];
                      setImageUrl(chosen);
                      setGalleryImages(reordered);
                      setActiveImageIdx(0);
                      showToast('Gambar Utama Diubah', 'Foto terpilih dijadikan gambar utama.');
                    }}
                    className="text-[10px] font-bold text-[#674ba7] dark:text-[#d0bcff] hover:underline cursor-pointer"
                  >
                    Jadikan Preview Ini Utama
                  </button>
                )}
              </div>
              <input
                type="text"
                required
                value={imageUrl}
                onChange={(e) => {
                  const val = e.target.value;
                  setImageUrl(val);
                  setGalleryImages((prev) => {
                    const rest = prev.slice(1);
                    return val ? [val, ...rest.filter((u) => u !== val)] : rest;
                  });
                }}
                placeholder="https://... atau upload gambar di atas"
                className="w-full px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">
                Tambah Gambar Galeri (Opsional)
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={newGalleryUrl}
                  onChange={(e) => setNewGalleryUrl(e.target.value)}
                  placeholder="Tempel URL gambar tambahan..."
                  className="flex-1 px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold"
                />
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = newGalleryUrl.trim();
                    if (!trimmed) return;
                    if (!galleryImages.includes(trimmed)) {
                      const next = [...galleryImages, trimmed];
                      setGalleryImages(next);
                      setActiveImageIdx(next.length - 1);
                    }
                    setNewGalleryUrl('');
                  }}
                  className="px-3 py-2 rounded-xl bg-[#eaddff] text-[#22055d] border-2 border-[#1c1b1b] text-xs font-bold shrink-0 cursor-pointer hover:bg-[#674ba7] hover:text-white"
                >
                  + Tambah
                </button>
              </div>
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

            <div>
              <label className="block text-xs font-bold mb-1.5">
                Status Publikasi
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as 'published' | 'draft' | 'trash')
                }
                className="w-full px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-bold cursor-pointer"
              >
                <option value="published">Published (Tampil di Toko)</option>
                <option value="draft">Draft (Disembunyikan)</option>
                <option value="trash">Trash (Tempat Sampah)</option>
              </select>
            </div>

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

            <div className="pt-2 space-y-2.5">
              {mode === 'create' ? (
                <>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    onClick={() => {
                      submitActionRef.current = 'back';
                      submitStatusOverrideRef.current = null;
                    }}
                    className="neo-btn w-full py-3.5 rounded-2xl bg-[#674ba7] dark:bg-[#d0bcff] text-white dark:text-[#22055d] font-headline font-bold text-sm border-2 border-[#1c1b1b] neo-shadow flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-lg">save</span>
                    {isSubmitting ? 'Menyimpan...' : 'Simpan & Terbitkan Produk'}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    onClick={() => {
                      submitActionRef.current = 'back';
                      submitStatusOverrideRef.current = 'draft';
                      setStatus('draft');
                    }}
                    className="neo-btn w-full py-3 px-3 rounded-2xl bg-[#ffe081] hover:bg-[#ffd557] text-[#231b00] font-headline font-bold text-xs sm:text-sm border-2 border-[#1c1b1b] neo-shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-lg">draft</span>
                    {isSubmitting ? 'Menyimpan...' : 'Simpan Sebagai Draft'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    onClick={() => {
                      submitActionRef.current = 'back';
                      submitStatusOverrideRef.current = null;
                    }}
                    className="neo-btn w-full py-3.5 px-3 rounded-2xl bg-[#674ba7] dark:bg-[#d0bcff] text-white dark:text-[#22055d] font-headline font-bold text-xs sm:text-sm border-2 border-[#1c1b1b] neo-shadow flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-lg">save</span>
                    {isSubmitting
                      ? 'Menyimpan...'
                      : 'Simpan & Kembali ke Daftar Produk'}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    onClick={() => {
                      submitActionRef.current = 'stay';
                      submitStatusOverrideRef.current = null;
                    }}
                    className="neo-btn w-full py-3 px-3 rounded-2xl bg-[#f6f3f2] dark:bg-[#1b1a22] text-[#1c1b1b] dark:text-[#f5f3f7] hover:bg-[#eaddff] dark:hover:bg-[#32303d] font-headline font-bold text-xs sm:text-sm border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-lg">edit_document</span>
                    {isSubmitting
                      ? 'Menyimpan...'
                      : 'Simpan & Tetap di Halaman Edit'}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    onClick={() => {
                      submitActionRef.current = 'back';
                      submitStatusOverrideRef.current = 'draft';
                      setStatus('draft');
                    }}
                    className="neo-btn w-full py-3 px-3 rounded-2xl bg-[#ffe081] hover:bg-[#ffd557] text-[#231b00] font-headline font-bold text-xs sm:text-sm border-2 border-[#1c1b1b] neo-shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-lg">draft</span>
                    {isSubmitting ? 'Menyimpan...' : 'Simpan Sebagai Draft'}
                  </button>
                </>
              )}
            </div>
          </section>
        </div>
      </form>

      {/* Lightbox Image Preview Modal with Left/Right Navigation */}
      {isPreviewModalOpen && galleryImages.length > 0 && (
        <div
          onClick={() => setIsPreviewModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full bg-white dark:bg-[#25242d] rounded-3xl border-2 border-[#1c1b1b] p-4 sm:p-5 neo-shadow-lg space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="font-headline font-bold text-sm text-[#1c1b1b] dark:text-[#f5f3f7]">
                Preview Gambar ({activeImageIdx + 1} / {galleryImages.length})
              </span>
              <button
                type="button"
                onClick={() => setIsPreviewModalOpen(false)}
                className="w-9 h-9 rounded-full bg-[#ffd9e3] text-[#3e0020] border-2 border-[#1c1b1b] flex items-center justify-center font-bold cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            <div className="relative aspect-square rounded-2xl overflow-hidden border-2 border-[#1c1b1b] bg-[#f6f3f2] dark:bg-[#1b1a22]">
              <img
                src={galleryImages[activeImageIdx]}
                alt={`${shortTitle || 'Preview'} - ${activeImageIdx + 1}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx((prev) =>
                        prev === 0 ? galleryImages.length - 1 : prev - 1
                      )
                    }
                    aria-label="Gambar sebelumnya"
                    className="neo-btn absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/95 dark:bg-[#25242d]/95 text-[#1c1b1b] dark:text-[#f5f3f7] border-2 border-[#1c1b1b] neo-shadow flex items-center justify-center cursor-pointer hover:bg-[#eaddff]"
                  >
                    <span className="material-symbols-outlined text-2xl">chevron_left</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx((prev) =>
                        prev === galleryImages.length - 1 ? 0 : prev + 1
                      )
                    }
                    aria-label="Gambar berikutnya"
                    className="neo-btn absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/95 dark:bg-[#25242d]/95 text-[#1c1b1b] dark:text-[#f5f3f7] border-2 border-[#1c1b1b] neo-shadow flex items-center justify-center cursor-pointer hover:bg-[#eaddff]"
                  >
                    <span className="material-symbols-outlined text-2xl">chevron_right</span>
                  </button>
                </>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="flex items-center justify-center gap-2 overflow-x-auto py-1">
                {galleryImages.map((img, idx) => (
                  <button
                    key={`modal-thumb-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`w-14 h-14 shrink-0 rounded-xl overflow-hidden border-2 cursor-pointer transition-all ${
                      activeImageIdx === idx
                        ? 'border-[#674ba7] ring-2 ring-[#674ba7]/40'
                        : 'border-[#1c1b1b]/40 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img}
                      alt={`Thumbnail ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {/* Create New Category Modal */}
      {isCatModalOpen && (
        <div
          onClick={() => !isCreatingCat && setIsCatModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#674ba7] dark:text-[#d0bcff]">
                  category
                </span>
                <h2 className="font-headline font-extrabold text-lg">
                  Buat Kategori Baru
                </h2>
              </div>
              <button
                type="button"
                disabled={isCreatingCat}
                onClick={() => setIsCatModalOpen(false)}
                className="p-1.5 rounded-lg border border-[#1c1b1b]/20 text-[#494551] dark:text-[#cbc4d1] hover:bg-[#f6f3f2] dark:hover:bg-[#1b1a22] cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            </div>

            <form onSubmit={handleCreateCategory} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Nama Kategori *</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={newCatForm.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    const autoSlug = nextTitle
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-+|-+$/g, '');
                    setNewCatForm((prev) => ({
                      ...prev,
                      title: nextTitle,
                      slug:
                        prev.slug === '' ||
                        prev.slug ===
                          prev.title
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/^-+|-+$/g, '')
                          ? autoSlug
                          : prev.slug,
                    }));
                  }}
                  placeholder="Contoh: Stiker & Dekorasi"
                  className="w-full px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Slug Kategori</label>
                <input
                  type="text"
                  value={newCatForm.slug}
                  onChange={(e) =>
                    setNewCatForm((prev) => ({ ...prev, slug: e.target.value }))
                  }
                  placeholder="otomatis-dari-nama"
                  className="w-full px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] font-mono text-[11px]"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Subjudul Singkat (Opsional)</label>
                <input
                  type="text"
                  value={newCatForm.subtitle}
                  onChange={(e) =>
                    setNewCatForm((prev) => ({ ...prev, subtitle: e.target.value }))
                  }
                  placeholder="Contoh: Koleksi stiker vinyl & die-cut estetik"
                  className="w-full px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] font-semibold"
                />
              </div>

              <div className="space-y-2">
                <label className="block font-bold">Gambar Kategori (Opsional)</label>

                <input
                  ref={catFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCategoryImageUpload}
                  className="hidden"
                />

                <div className="flex items-center gap-2.5">
                  {newCatForm.imageUrl && (
                    <div className="relative w-12 h-12 rounded-xl overflow-hidden border-2 border-[#1c1b1b] shrink-0 bg-[#f6f3f2] dark:bg-[#1b1a22]">
                      <img
                        src={newCatForm.imageUrl}
                        alt="Preview kategori"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setNewCatForm((prev) => ({ ...prev, imageUrl: '' }));
                          setCatCompressionSummary(null);
                        }}
                        title="Hapus gambar"
                        className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={isCompressingCatImage}
                    onClick={() => catFileInputRef.current?.click()}
                    className="neo-btn flex-1 py-2 px-3 rounded-xl bg-[#eaddff] text-[#22055d] border-2 border-dashed border-[#674ba7] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#d0bcff] disabled:opacity-50 transition-colors"
                  >
                    <span className="material-symbols-outlined text-base">
                      {isCompressingCatImage ? 'hourglass_top' : 'cloud_upload'}
                    </span>
                    {isCompressingCatImage
                      ? 'Mengompres gambar...'
                      : 'Upload Gambar (Auto Kompres)'}
                  </button>
                </div>

                {catCompressionSummary && (
                  <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                    <span className="material-symbols-outlined text-sm">compress</span>
                    {catCompressionSummary}
                  </p>
                )}

                <input
                  type="text"
                  value={newCatForm.imageUrl}
                  onChange={(e) =>
                    setNewCatForm((prev) => ({ ...prev, imageUrl: e.target.value }))
                  }
                  placeholder="https://... atau upload gambar di atas"
                  className="w-full px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] font-semibold"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isCreatingCat}
                  onClick={() => setIsCatModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500 text-white border-2 border-[#1c1b1b] font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isCreatingCat}
                  className="neo-btn px-4 py-2 rounded-xl bg-[#674ba7] text-white border-2 border-[#1c1b1b] font-bold neo-shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {isCreatingCat ? 'Menyimpan...' : 'Buat Kategori'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
