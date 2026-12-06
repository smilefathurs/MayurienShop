'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useShop, OrderRecord } from '@/context/ShopContext';
import { CATEGORIES, CategoryInfo, formatIDR, PRODUCTS, Product } from '@/data/products';
import { api } from '@/services/api';

type AdminTab = 'overview' | 'orders' | 'products' | 'vouchers' | 'customers' | 'admins';

interface VoucherRow {
  id: string;
  code: string;
  discount: number;
  min_spend: number;
  is_active: boolean;
  created_at?: string;
}

interface CustomerRow {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: 'customer' | 'admin';
  points: number;
  tier: string;
  created_at: string;
}

const ORDER_STATUSES = [
  { value: 'pending_payment', label: 'Menunggu Bayar', color: 'bg-[#ffe081] text-[#231b00]' },
  { value: 'paid', label: 'Lunas', color: 'bg-[#eaddff] text-[#22055d]' },
  { value: 'processing', label: 'Dikemas', color: 'bg-sky-200 text-sky-950' },
  { value: 'shipped', label: 'Dikirim', color: 'bg-indigo-200 text-indigo-950' },
  { value: 'delivered', label: 'Selesai', color: 'bg-emerald-200 text-emerald-950' },
  { value: 'cancelled', label: 'Dibatalkan', color: 'bg-rose-200 text-rose-950' },
];

function getStatusMeta(status?: string) {
  return ORDER_STATUSES.find((s) => s.value === status) || ORDER_STATUSES[1];
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const {
    currentUser,
    userOrders,
    updateOrderStatus,
    setIsAuthModalOpen,
    logout,
    showToast,
  } = useShop();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    const paramTab = new URLSearchParams(window.location.search).get('tab');
    if (
      paramTab === 'overview' ||
      paramTab === 'orders' ||
      paramTab === 'products' ||
      paramTab === 'vouchers' ||
      paramTab === 'customers' ||
      paramTab === 'admins'
    ) {
      setTab(paramTab);
    }
  }, []);

  // Orders state
  const [orders, setOrders] = useState<OrderRecord[]>(userOrders);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  // Products state
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [categoriesList, setCategoriesList] = useState<CategoryInfo[]>(CATEGORIES);
  const [productSearch, setProductSearch] = useState('');
  const [productCatFilter, setProductCatFilter] = useState('all');
  const [productStatusFilter, setProductStatusFilter] = useState<'published' | 'draft' | 'trash' | 'all'>('published');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [productViewMode, setProductViewMode] = useState<'grid-3' | 'grid-2' | 'list'>('grid-3');
  const [productPricePreset, setProductPricePreset] = useState<string>('all');
  const [productMinPrice, setProductMinPrice] = useState<string>('');
  const [productMaxPrice, setProductMaxPrice] = useState<string>('');

  // Vouchers state
  const [vouchers, setVouchers] = useState<VoucherRow[]>([]);
  const [voucherForm, setVoucherForm] = useState({
    code: '',
    discount: '15000',
    min_spend: '50000',
  });

  // Customers & Admins state
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [adminSearch, setAdminSearch] = useState('');
  const [accountModalRole, setAccountModalRole] = useState<'customer' | 'admin' | null>(null);
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [showAccountPassword, setShowAccountPassword] = useState(false);
  const [accountForm, setAccountForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    tier: 'Member Reguler',
    points: '0',
  });

  const isAdminUser =
    currentUser &&
    (currentUser.role === 'admin' ||
      currentUser.role === 'super_admin' ||
      currentUser.tier?.toLowerCase() === 'super admin');

  const isSuperAdmin = Boolean(
    currentUser &&
      (currentUser.role === 'super_admin' ||
        (currentUser.role === 'admin' &&
          currentUser.tier?.toLowerCase() === 'super admin'))
  );

  useEffect(() => {
    if (tab === 'admins' && currentUser && !isSuperAdmin) {
      setTab('overview');
    }
  }, [tab, currentUser, isSuperAdmin]);

  const fetchAllAdminData = useCallback(async () => {
    if (!isAdminUser) return;
    setIsRefreshing(true);
    try {
      const [ordRes, prodRes, vouchRes, usrRes, catRes] = await Promise.all([
        api.orders.list().catch(() => ({ success: false, orders: [] })),
        api.products.list({ limit: 50, includeAll: true }).catch(() => ({ success: false, products: [] })),
        api.vouchers.listAll().catch(() => ({ success: false, vouchers: [] })),
        api.admin.listUsers().catch(() => ({ success: false, users: [] })),
        api.categories.list().catch(() => ({ success: false, categories: [] })),
      ]);

      if (ordRes.success && ordRes.orders) setOrders(ordRes.orders);
      if (prodRes.success && prodRes.products?.length > 0) setProducts(prodRes.products);
      if (vouchRes.success && vouchRes.vouchers) setVouchers(vouchRes.vouchers);
      if (usrRes.success && usrRes.users) setCustomers(usrRes.users);
      if (catRes.success && Array.isArray(catRes.categories)) {
        const validCats = catRes.categories.filter((c) => c.slug !== 'all');
        if (validCats.length > 0) setCategoriesList(validCats);
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [isAdminUser]);

  useEffect(() => {
    setOrders(userOrders);
  }, [userOrders]);

  useEffect(() => {
    fetchAllAdminData();
  }, [fetchAllAdminData]);

  // Analytics KPIs
  const analytics = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const totalRevenue = validOrders.reduce((sum, o) => sum + Number(o.grandTotal || 0), 0);
    const pendingActionCount = orders.filter(
      (o) => o.status === 'paid' || o.status === 'pending_payment' || o.status === 'processing'
    ).length;
    const lowStockProducts = products.filter(
      (p) => (p.status || 'published') === 'published' && p.stock < 5
    );

    const statusCounts: Record<string, number> = {};
    for (const s of ORDER_STATUSES) statusCounts[s.value] = 0;
    for (const o of orders) {
      const st = o.status || 'paid';
      statusCounts[st] = (statusCounts[st] || 0) + 1;
    }

    const customerCount = customers.filter((c) => c.role === 'customer').length;

    return {
      totalRevenue,
      totalOrders: orders.length,
      pendingActionCount,
      lowStockProducts,
      totalCustomers: customerCount,
      statusCounts,
    };
  }, [orders, products, customers]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && (o.status || 'paid') !== orderStatusFilter) {
        return false;
      }
      if (orderSearch.trim()) {
        const q = orderSearch.toLowerCase();
        const matchId = o.orderId?.toLowerCase().includes(q);
        const matchName = o.customer?.fullName?.toLowerCase().includes(q);
        const matchEmail = o.customer?.email?.toLowerCase().includes(q);
        const matchTracking = o.trackingNumber?.toLowerCase().includes(q);
        if (!matchId && !matchName && !matchEmail && !matchTracking) return false;
      }
      return true;
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const productStatusCounts = useMemo(() => {
    const counts = { published: 0, draft: 0, trash: 0, all: products.length };
    for (const p of products) {
      const st = p.status || 'published';
      if (st === 'published') counts.published++;
      else if (st === 'draft') counts.draft++;
      else if (st === 'trash') counts.trash++;
    }
    return counts;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const minPrice = productMinPrice.trim() !== '' ? Number(productMinPrice) : null;
    const maxPrice = productMaxPrice.trim() !== '' ? Number(productMaxPrice) : null;

    return products.filter((p) => {
      const st = p.status || 'published';
      if (productStatusFilter !== 'all' && st !== productStatusFilter) return false;
      if (lowStockOnly && p.stock >= 5) return false;
      if (productCatFilter !== 'all' && p.categorySlug !== productCatFilter) return false;
      if (minPrice !== null && !Number.isNaN(minPrice) && p.price < minPrice) return false;
      if (maxPrice !== null && !Number.isNaN(maxPrice) && p.price > maxPrice) return false;
      if (productSearch.trim()) {
        const q = productSearch.toLowerCase();
        if (
          !p.title.toLowerCase().includes(q) &&
          !p.shortTitle.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [products, productSearch, productCatFilter, productStatusFilter, lowStockOnly, productMinPrice, productMaxPrice]);

  const customerAccounts = useMemo(
    () => customers.filter((c) => c.role !== 'admin'),
    [customers]
  );

  const adminAccounts = useMemo(
    () => customers.filter((c) => c.role === 'admin'),
    [customers]
  );

  const filteredCustomers = useMemo(() => {
    return customerAccounts.filter((c) => {
      if (!customerSearch.trim()) return true;
      const q = customerSearch.toLowerCase();
      return (
        c.full_name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.tier.toLowerCase().includes(q)
      );
    });
  }, [customerAccounts, customerSearch]);

  const filteredAdmins = useMemo(() => {
    return adminAccounts.filter((c) => {
      if (!adminSearch.trim()) return true;
      const q = adminSearch.toLowerCase();
      return (
        c.full_name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.tier.toLowerCase().includes(q)
      );
    });
  }, [adminAccounts, adminSearch]);

  const superAdminList = useMemo(
    () =>
      filteredAdmins.filter(
        (a) => (a.tier || '').toLowerCase() === 'super admin'
      ),
    [filteredAdmins]
  );

  const storeAdminList = useMemo(
    () =>
      filteredAdmins.filter(
        (a) => (a.tier || '').toLowerCase() !== 'super admin'
      ),
    [filteredAdmins]
  );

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
            Silakan masuk menggunakan akun dengan role <strong>admin</strong> untuk mengakses halaman pengelola toko.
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
            Akun <strong>{currentUser.email}</strong> memiliki role{' '}
            <span className="px-2 py-0.5 rounded bg-[#eaddff] text-[#22055d] font-bold">
              {currentUser.role}
            </span>
            . Hanya role <strong>admin</strong> yang dapat mengelola marketplace ini.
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

  // Handlers
  const handleStatusChange = async (orderId: string, nextStatus: string) => {
    const ok = await updateOrderStatus(orderId, nextStatus);
    if (ok) {
      setOrders((prev) =>
        prev.map((o) => (o.orderId === orderId ? { ...o, status: nextStatus } : o))
      );
      if (selectedOrder?.orderId === orderId) {
        setSelectedOrder((prev) => (prev ? { ...prev, status: nextStatus } : null));
      }
    }
  };

  const handleStockAdjust = async (product: Product, delta: number) => {
    const nextStock = Math.max(0, product.stock + delta);
    const res = await api.products.updateStock(product.id, nextStock);
    if (res.success) {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, stock: nextStock } : p))
      );
      showToast('Stok Diperbarui ✅', `${product.shortTitle}: ${nextStock} pcs`);
    } else {
      showToast('Gagal Update Stok', res.message || 'Coba lagi.', 'warning');
    }
  };

  const handleProductStatusChange = async (
    prod: Product,
    nextStatus: 'published' | 'draft' | 'trash'
  ) => {
    const res = await api.products.updateStatus(prod.id, nextStatus);
    if (res.success) {
      setProducts((prev) =>
        prev.map((p) => (p.id === prod.id ? { ...p, status: nextStatus } : p))
      );
      const label =
        nextStatus === 'published'
          ? 'Dipublikasikan'
          : nextStatus === 'draft'
          ? 'Dipindahkan ke Draft'
          : 'Dipindahkan ke Trash';
      showToast(`Produk ${label} ✅`, prod.shortTitle, 'info');
    } else {
      showToast('Gagal Ubah Status', res.message || 'Coba lagi.', 'warning');
    }
  };

  const handleDeleteProduct = async (prod: Product, permanent = false) => {
    const msg = permanent
      ? `Hapus PERMANEN "${prod.shortTitle}"? Data tidak bisa dikembalikan!`
      : `Pindahkan "${prod.shortTitle}" ke Trash?`;
    if (!window.confirm(msg)) return;
    const res = await api.products.remove(prod.id, permanent);
    if (res.success) {
      if (permanent) {
        setProducts((prev) => prev.filter((p) => p.id !== prod.id));
        showToast('Produk Dihapus Permanen', prod.shortTitle, 'info');
      } else {
        setProducts((prev) =>
          prev.map((p) => (p.id === prod.id ? { ...p, status: 'trash' } : p))
        );
        showToast('Produk Dipindahkan ke Trash', prod.shortTitle, 'info');
      }
    } else {
      showToast('Gagal Hapus Produk', res.message || 'Produk mungkin terkait dengan pesanan.', 'warning');
    }
  };

  const handleCreateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await api.vouchers.create({
      code: voucherForm.code,
      discount: Number(voucherForm.discount),
      min_spend: Number(voucherForm.min_spend),
    });
    if (res.success && res.voucher) {
      setVouchers((prev) => [res.voucher, ...prev]);
      setVoucherForm({ code: '', discount: '15000', min_spend: '50000' });
      showToast('Voucher Dibuat 🎉', res.message);
    } else {
      showToast('Gagal Buat Voucher', res.message || 'Cek kode promo.', 'warning');
    }
  };

  const handleToggleVoucher = async (v: VoucherRow) => {
    const nextState = !v.is_active;
    const res = await api.vouchers.toggle(v.id, nextState);
    if (res.success) {
      setVouchers((prev) =>
        prev.map((item) => (item.id === v.id ? { ...item, is_active: nextState } : item))
      );
      showToast('Voucher Diperbarui', `${v.code}: ${nextState ? 'Aktif' : 'Nonaktif'}`, 'info');
    }
  };

  const handleDeleteVoucher = async (v: VoucherRow) => {
    if (!window.confirm(`Hapus voucher ${v.code}?`)) return;
    const res = await api.vouchers.remove(v.id);
    if (res.success) {
      setVouchers((prev) => prev.filter((item) => item.id !== v.id));
      showToast('Voucher Dihapus', v.code, 'info');
    }
  };

  const handleUpdateCustomer = async (
    cust: CustomerRow,
    updates: { tier?: string; points?: number; role?: 'admin' | 'customer' }
  ) => {
    const res = await api.admin.updateUser({ id: cust.id, ...updates });
    if (res.success) {
      setCustomers((prev) =>
        prev.map((c) => (c.id === cust.id ? { ...c, ...updates } : c))
      );
      showToast('Pelanggan Diperbarui ✅', cust.full_name);
    } else {
      showToast('Gagal Update', res.message || 'Coba lagi.', 'warning');
    }
  };

  const handleDeleteAdmin = async (cust: CustomerRow) => {
    if (!isSuperAdmin) return;
    if (
      !window.confirm(
        `Hapus akun admin "${cust.full_name}" (${cust.email}) secara permanen?`
      )
    ) {
      return;
    }
    const res = await api.admin.deleteUser(cust.id);
    if (res.success) {
      setCustomers((prev) => prev.filter((c) => c.id !== cust.id));
      showToast('Admin Dihapus', cust.full_name, 'info');
    } else {
      showToast('Gagal Hapus Admin', res.message || 'Coba lagi.', 'warning');
    }
  };

  const openCreateAccountModal = (role: 'customer' | 'admin') => {
    if (role === 'admin' && !isSuperAdmin) {
      showToast(
        'Akses Ditolak',
        'Hanya Super Admin yang dapat menambahkan akun Admin.',
        'warning'
      );
      return;
    }
    setAccountForm({
      fullName: '',
      email: '',
      password: '',
      phone: '',
      tier: role === 'admin' ? 'Super Admin' : 'Member Reguler',
      points: '0',
    });
    setShowAccountPassword(false);
    setAccountModalRole(role);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountModalRole) return;
    setIsCreatingAccount(true);
    try {
      const res = await api.admin.createUser({
        fullName: accountForm.fullName.trim(),
        email: accountForm.email.trim(),
        password: accountForm.password,
        phone: accountForm.phone.trim() || undefined,
        role: accountModalRole,
        tier: accountForm.tier,
        points: Math.max(0, Number(accountForm.points) || 0),
      });
      if (res.success && res.user) {
        setCustomers((prev) => [res.user!, ...prev]);
        showToast(
          accountModalRole === 'admin' ? 'Admin Ditambahkan ✅' : 'Pelanggan Ditambahkan ✅',
          res.needsEmailConfirmation
            ? `${res.user.full_name} dibuat (menunggu verifikasi email).`
            : `${res.user.full_name} berhasil dibuat dan aktif.`
        );
        setAccountModalRole(null);
      } else {
        showToast('Gagal Membuat Akun', res.message || 'Periksa kembali data yang dimasukkan.', 'warning');
      }
    } finally {
      setIsCreatingAccount(false);
    }
  };

  const navItems: { id: AdminTab; label: string; icon: string; badge?: number }[] = [
    { id: 'overview', label: 'Ringkasan', icon: 'dashboard' },
    { id: 'orders', label: 'Pesanan', icon: 'receipt_long', badge: analytics.totalOrders },
    { id: 'products', label: 'Produk & Stok', icon: 'inventory_2', badge: products.length },
    { id: 'vouchers', label: 'Voucher & Promo', icon: 'confirmation_number', badge: vouchers.length },
    { id: 'customers', label: 'Pelanggan', icon: 'group', badge: customerAccounts.length },
    ...(isSuperAdmin
      ? [
          {
            id: 'admins' as const,
            label: 'Pengelola / Admin',
            icon: 'admin_panel_settings',
            badge: adminAccounts.length,
          },
        ]
      : []),
  ];

  const renderAccountCard = (cust: CustomerRow) => (
    <div
      key={cust.id}
      className="p-4 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-headline font-bold text-sm">{cust.full_name}</h3>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border border-[#1c1b1b] uppercase ${
                cust.role === 'admin' ? 'bg-[#674ba7] text-white' : 'bg-[#eaddff] text-[#22055d]'
              }`}
            >
              {cust.role}
            </span>
          </div>
          <p className="text-xs text-[#494551] dark:text-[#cbc4d1]">{cust.email}</p>
          {cust.phone && (
            <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1]">{cust.phone}</p>
          )}
        </div>
        <span className="px-2.5 py-1 rounded-full bg-[#ffe081] text-[#231b00] border border-[#1c1b1b] text-xs font-bold tabular-nums">
          ✨ {cust.points.toLocaleString('id-ID')} Poin
        </span>
      </div>

      <div className="pt-2.5 border-t border-[#1c1b1b]/15 dark:border-[#484554] flex flex-wrap items-center justify-between gap-2">
        {cust.role === 'admin' ? (
          isSuperAdmin && cust.id !== currentUser?.id ? (
            <select
              value={cust.tier}
              onChange={(e) => handleUpdateCustomer(cust, { tier: e.target.value })}
              className="px-2.5 py-1 rounded-lg bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b] text-[11px] font-bold cursor-pointer"
            >
              <option value="Super Admin">Super Admin</option>
              <option value="Admin Toko">Admin Toko</option>
            </select>
          ) : (
            <span className="px-2.5 py-1 rounded-lg bg-[#eaddff] text-[#22055d] border border-[#1c1b1b] text-[11px] font-bold">
              {cust.tier}
            </span>
          )
        ) : (
          <div className="flex items-center gap-1.5">
            <select
              value={cust.tier}
              onChange={(e) => handleUpdateCustomer(cust, { tier: e.target.value })}
              className="px-2.5 py-1 rounded-lg bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b] text-[11px] font-bold cursor-pointer"
            >
              <option value="Member Reguler">Member Reguler</option>
              <option value="VIP Member">VIP Member</option>
            </select>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleUpdateCustomer(cust, { points: cust.points + 100 })}
            className="px-2.5 py-1 rounded-lg bg-[#ffd9e3] text-[#3e0020] border border-[#1c1b1b] text-[11px] font-bold cursor-pointer"
          >
            +100 Poin
          </button>
          {cust.role === 'admin' && isSuperAdmin && (
            cust.id === currentUser?.id ? (
              <span className="px-2 py-1 rounded-lg bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b]/20 text-[10px] font-bold text-[#494551] dark:text-[#cbc4d1]">
                Akun Anda
              </span>
            ) : (
              <button
                type="button"
                onClick={() => handleDeleteAdmin(cust)}
                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white border border-[#1c1b1b] text-[11px] font-bold cursor-pointer"
              >
                Hapus
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Top Admin Header */}
      <div className="rounded-3xl bg-gradient-to-r from-[#eaddff]/60 via-[#ffffff] to-[#ffd9e3]/60 dark:from-[#2c2540] dark:via-[#25242d] dark:to-[#3b2032] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#674ba7] text-white border-2 border-[#1c1b1b] text-xs font-bold">
              <span className="material-symbols-outlined text-sm">shield_person</span>
              {currentUser.tier || 'Super Admin'}
            </span>
            <span className="text-xs font-bold text-[#9b3e64] dark:text-[#fe8eb7]">
              MayurienShop Seller Center
            </span>
          </div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-[#1c1b1b] dark:text-[#f5f3f7]">
            Dashboard Pengelola Marketplace
          </h1>
          <p className="text-xs sm:text-sm text-[#494551] dark:text-[#cbc4d1]">
            Halo, <strong>{currentUser.fullName}</strong> ({currentUser.email}) — pantau penjualan, stok, promo, dan pelanggan secara real-time.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-center">
          <button
            type="button"
            onClick={fetchAllAdminData}
            disabled={isRefreshing}
            className="neo-btn px-4 py-2.5 rounded-xl bg-white dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span className={`material-symbols-outlined text-base ${isRefreshing ? 'animate-spin' : ''}`}>
              sync
            </span>
            {isRefreshing ? 'Menyegarkan...' : 'Refresh Data'}
          </button>
          <a
            href="/catalog"
            target="_blank"
            rel="noopener noreferrer"
            className="neo-btn px-4 py-2.5 rounded-xl bg-[#ffe081] text-[#231b00] border-2 border-[#1c1b1b] neo-shadow-sm text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">storefront</span>
            Lihat Toko
            <span className="material-symbols-outlined text-sm">open_in_new</span>
          </a>
        </div>
      </div>

      {/* Main Content Layout: Left Vertical Sidebar (stretches to above footer) + Right Tab Content */}
      <div className="flex flex-col lg:flex-row gap-6 lg:items-stretch min-h-[calc(100vh-16rem)]">
        {/* Left Vertical Navigation Menu */}
        <aside className="w-full lg:w-68 shrink-0 flex flex-col">
          <div className="flex-1 flex flex-col justify-between p-2.5 sm:p-3 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm gap-4">
            <nav
              aria-label="Menu Dashboard Admin"
              className="flex flex-row lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible"
            >
              {navItems.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`neo-btn shrink-0 lg:w-full px-3.5 py-2.5 rounded-2xl border-2 font-headline font-bold text-xs sm:text-sm flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#674ba7] dark:bg-[#d0bcff] text-white dark:text-[#22055d] border-[#1c1b1b] neo-shadow-sm'
                        : 'bg-transparent border-transparent hover:border-[#1c1b1b]/25 dark:hover:border-[#484554] text-[#1c1b1b] dark:text-[#f5f3f7] hover:bg-[#f6f3f2] dark:hover:bg-[#32303d]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="material-symbols-outlined text-lg shrink-0">
                        {item.icon}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#ffd9e3] text-[#3e0020] border border-[#1c1b1b] text-[10px] font-extrabold tabular-nums shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => router.push('/admin/reports')}
                className="neo-btn shrink-0 lg:w-full px-3.5 py-2.5 rounded-2xl border-2 bg-transparent border-transparent hover:border-[#1c1b1b]/25 dark:hover:border-[#484554] text-[#1c1b1b] dark:text-[#f5f3f7] hover:bg-[#f6f3f2] dark:hover:bg-[#32303d] font-headline font-bold text-xs sm:text-sm flex items-center justify-between gap-2 cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="material-symbols-outlined text-lg shrink-0">
                    bar_chart
                  </span>
                  <span className="truncate">Laporan Penjualan</span>
                </span>
                <span className="material-symbols-outlined text-sm shrink-0 opacity-70">
                  arrow_forward
                </span>
              </button>
            </nav>

            {/* Bottom Account Info + Logout Button */}
            <div className="hidden lg:flex flex-col gap-3 pt-3 border-t-2 border-[#1c1b1b]/15 dark:border-[#484554] mt-auto">
              <div className="p-3 rounded-2xl bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b]/20 dark:border-[#484554] space-y-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#eaddff] dark:bg-[#4f348d] text-[#22055d] dark:text-[#eaddff] border-2 border-[#1c1b1b] flex items-center justify-center font-headline font-bold text-sm shrink-0">
                    {(currentUser.fullName || 'A').slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-headline font-bold text-xs text-[#1c1b1b] dark:text-[#f5f3f7] truncate">
                      {currentUser.fullName}
                    </p>
                    <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1] truncate">
                      {currentUser.email}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full bg-[#674ba7] text-white border border-[#1c1b1b] text-[10px] font-bold">
                    {currentUser.tier || (isSuperAdmin ? 'Super Admin' : 'Admin Toko')}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#eaddff] text-[#22055d] border border-[#1c1b1b] text-[10px] font-bold uppercase">
                    {currentUser.role}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  logout();
                  router.push('/');
                }}
                className="neo-btn w-full py-2.5 px-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white border-2 border-[#1c1b1b] neo-shadow-sm font-headline font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">logout</span>
                Keluar / Logout
              </button>
            </div>
          </div>
        </aside>

        {/* Right Content Area */}
        <div className="flex-1 min-w-0 w-full">

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#494551] dark:text-[#cbc4d1]">
                  Total Omzet Toko
                </span>
                <span className="w-9 h-9 rounded-xl bg-[#eaddff] text-[#22055d] border border-[#1c1b1b] flex items-center justify-center">
                  <span className="material-symbols-outlined text-lg">payments</span>
                </span>
              </div>
              <p className="font-headline text-2xl font-bold text-[#674ba7] dark:text-[#d0bcff] tabular-nums">
                {formatIDR(analytics.totalRevenue)}
              </p>
              <p className="text-[11px] font-semibold text-[#494551] dark:text-[#cbc4d1]">
                Dari {orders.filter((o) => o.status !== 'cancelled').length} transaksi valid
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#494551] dark:text-[#cbc4d1]">
                  Total Pesanan
                </span>
                <span className="w-9 h-9 rounded-xl bg-[#ffd9e3] text-[#3e0020] border border-[#1c1b1b] flex items-center justify-center">
                  <span className="material-symbols-outlined text-lg">shopping_bag</span>
                </span>
              </div>
              <p className="font-headline text-2xl font-bold tabular-nums">
                {analytics.totalOrders}
              </p>
              <p className="text-[11px] font-bold text-[#9b3e64] dark:text-[#fe8eb7]">
                {analytics.pendingActionCount} pesanan perlu diproses
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#494551] dark:text-[#cbc4d1]">
                  Katalog Produk
                </span>
                <span className="w-9 h-9 rounded-xl bg-[#ffe081] text-[#231b00] border border-[#1c1b1b] flex items-center justify-center">
                  <span className="material-symbols-outlined text-lg">inventory_2</span>
                </span>
              </div>
              <p className="font-headline text-2xl font-bold tabular-nums">
                {products.length} SKU
              </p>
              <p className="text-[11px] font-bold text-amber-700 dark:text-[#ffe081]">
                {analytics.lowStockProducts.length} produk stok menipis (&lt;5)
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#494551] dark:text-[#cbc4d1]">
                  Pelanggan Terdaftar
                </span>
                <span className="w-9 h-9 rounded-xl bg-emerald-200 text-emerald-950 border border-[#1c1b1b] flex items-center justify-center">
                  <span className="material-symbols-outlined text-lg">group</span>
                </span>
              </div>
              <p className="font-headline text-2xl font-bold tabular-nums">
                {analytics.totalCustomers} Akun
              </p>
              <p className="text-[11px] font-semibold text-[#494551] dark:text-[#cbc4d1]">
                {vouchers.filter((v) => v.is_active).length} voucher promo aktif
              </p>
            </div>
          </div>

          {/* Order Status Pipeline */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-3">
            <h2 className="font-headline font-bold text-base">
              Pipeline Status Pesanan
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {ORDER_STATUSES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => {
                    setOrderStatusFilter(s.value);
                    setTab('orders');
                  }}
                  className="p-3 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b]/20 dark:border-[#484554] hover:border-[#674ba7] text-left transition-colors cursor-pointer"
                >
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border border-[#1c1b1b] ${s.color}`}>
                    {s.label}
                  </span>
                  <p className="font-headline text-xl font-bold mt-2 tabular-nums">
                    {analytics.statusCounts[s.value] || 0}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Low Stock Alerts */}
            <div className="p-5 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline font-bold text-base flex items-center gap-2">
                  <span className="material-symbols-outlined text-amber-600">warning</span>
                  Peringatan Stok Menipis ({analytics.lowStockProducts.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('products')}
                  className="text-xs font-bold text-[#674ba7] dark:text-[#d0bcff] hover:underline cursor-pointer"
                >
                  Kelola Semua →
                </button>
              </div>
              {analytics.lowStockProducts.length === 0 ? (
                <p className="text-xs text-[#494551] dark:text-[#cbc4d1]">
                  Semua stok produk aman (&ge; 5 pcs) ✨
                </p>
              ) : (
                <div className="space-y-2.5">
                  {analytics.lowStockProducts.slice(0, 5).map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b]/15"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={p.imageUrl}
                          alt={p.shortTitle}
                          className="w-10 h-10 rounded-lg object-cover border border-[#1c1b1b]"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{p.shortTitle}</p>
                          <p className="text-[11px] font-extrabold text-[#9b3e64] dark:text-[#fe8eb7]">
                            Sisa {p.stock} pcs
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleStockAdjust(p, 5)}
                        className="px-2.5 py-1 rounded-lg bg-[#eaddff] text-[#22055d] border border-[#1c1b1b] text-[11px] font-bold shrink-0 cursor-pointer hover:bg-[#674ba7] hover:text-white"
                      >
                        +5 Stok
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Orders */}
            <div className="p-5 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline font-bold text-base flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#674ba7] dark:text-[#d0bcff]">
                    receipt_long
                  </span>
                  Pesanan Terbaru
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="text-xs font-bold text-[#674ba7] dark:text-[#d0bcff] hover:underline cursor-pointer"
                >
                  Lihat Semua →
                </button>
              </div>
              {orders.length === 0 ? (
                <p className="text-xs text-[#494551] dark:text-[#cbc4d1]">
                  Belum ada pesanan masuk.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {orders.slice(0, 5).map((ord) => {
                    const meta = getStatusMeta(ord.status);
                    return (
                      <div
                        key={ord.orderId}
                        onClick={() => setSelectedOrder(ord)}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b]/15 cursor-pointer hover:border-[#674ba7]"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#674ba7] dark:text-[#d0bcff]">
                            {ord.orderId} · <span className="text-[#1c1b1b] dark:text-[#f5f3f7]">{ord.customer?.fullName}</span>
                          </p>
                          <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1]">
                            {ord.items.length} item · {formatIDR(ord.grandTotal)}
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border border-[#1c1b1b] shrink-0 ${meta.color}`}>
                          {meta.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm flex flex-col md:flex-row gap-3 md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <span className="material-symbols-outlined text-base absolute left-3 top-2.5 text-[#494551]">
                search
              </span>
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Cari Order ID, nama pembeli, email, resi..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] text-xs font-semibold"
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setOrderStatusFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border border-[#1c1b1b] cursor-pointer ${
                  orderStatusFilter === 'all' ? 'bg-[#674ba7] text-white' : 'bg-[#f6f3f2] dark:bg-[#1b1a22]'
                }`}
              >
                Semua ({orders.length})
              </button>
              {ORDER_STATUSES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => setOrderStatusFilter(s.value)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border border-[#1c1b1b] cursor-pointer ${
                    orderStatusFilter === s.value ? 'bg-[#674ba7] text-white' : 'bg-[#f6f3f2] dark:bg-[#1b1a22]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] text-center text-sm text-[#494551] dark:text-[#cbc4d1]">
              Tidak ada pesanan yang cocok dengan filter ini.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((ord) => {
                const meta = getStatusMeta(ord.status);
                return (
                  <div
                    key={ord.orderId}
                    className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <strong className="font-headline text-base text-[#674ba7] dark:text-[#d0bcff]">
                          {ord.orderId}
                        </strong>
                        <span className={`px-2.5 py-0.5 rounded-full border border-[#1c1b1b] text-[11px] font-bold ${meta.color}`}>
                          {meta.label}
                        </span>
                        <span className="text-xs font-semibold text-[#494551] dark:text-[#cbc4d1]">
                          Resi: <strong className="tabular-nums">{ord.trackingNumber}</strong>
                        </span>
                      </div>
                      <p className="text-xs font-bold">
                        {ord.customer?.fullName} · {ord.customer?.phone} · {ord.customer?.email}
                      </p>
                      <p className="text-xs text-[#494551] dark:text-[#cbc4d1]">
                        {ord.items.map((i) => `${i.quantity}x ${i.title}`).join(', ')}
                      </p>
                      <p className="text-xs font-extrabold text-[#1c1b1b] dark:text-[#f5f3f7] tabular-nums">
                        Total Tagihan: {formatIDR(ord.grandTotal)}{' '}
                        <span className="font-normal text-[#494551] dark:text-[#cbc4d1]">
                          ({ord.paymentMethodId?.toUpperCase()} · {ord.shippingMethodId})
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(ord)}
                        className="neo-btn px-3.5 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] text-xs font-bold cursor-pointer"
                      >
                        Detail Pesanan
                      </button>
                      <select
                        value={ord.status || 'paid'}
                        onChange={(e) => handleStatusChange(ord.orderId, e.target.value)}
                        className="px-3 py-2 rounded-xl bg-[#eaddff] dark:bg-[#4f348d] text-[#22055d] dark:text-[#eaddff] border-2 border-[#1c1b1b] text-xs font-bold cursor-pointer"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PRODUCTS & STOCK */}
      {tab === 'products' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
              <div className="flex flex-col sm:flex-row gap-2.5 flex-1 flex-wrap">
                <div className="relative flex-1 min-w-[200px] max-w-xs">
                  <span className="material-symbols-outlined text-base absolute left-3 top-2.5 text-[#494551]">
                    search
                  </span>
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Cari nama produk..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] text-xs font-semibold"
                  />
                </div>
                <select
                  value={productCatFilter}
                  onChange={(e) => setProductCatFilter(e.target.value)}
                  aria-label="Filter kategori produk"
                  className="px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] text-xs font-bold cursor-pointer"
                >
                  <option value="all">Semua Kategori</option>
                  {categoriesList.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={productPricePreset}
                  aria-label="Filter rentang harga produk"
                  onChange={(e) => {
                    const val = e.target.value;
                    setProductPricePreset(val);
                    if (val === 'all') {
                      setProductMinPrice('');
                      setProductMaxPrice('');
                    } else if (val === 'under-25k') {
                      setProductMinPrice('');
                      setProductMaxPrice('25000');
                    } else if (val === '25k-50k') {
                      setProductMinPrice('25000');
                      setProductMaxPrice('50000');
                    } else if (val === '50k-100k') {
                      setProductMinPrice('50000');
                      setProductMaxPrice('100000');
                    } else if (val === 'above-100k') {
                      setProductMinPrice('100000');
                      setProductMaxPrice('');
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] text-xs font-bold cursor-pointer"
                >
                  <option value="all">Semua Harga</option>
                  <option value="under-25k">&lt; Rp 25.000</option>
                  <option value="25k-50k">Rp 25.000 - Rp 50.000</option>
                  <option value="50k-100k">Rp 50.000 - Rp 100.000</option>
                  <option value="above-100k">&gt; Rp 100.000</option>
                  <option value="custom">Rentang Harga Kustom</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => router.push('/admin/products/new')}
                className="neo-btn px-4 py-2.5 rounded-xl bg-[#674ba7] text-white font-headline font-bold text-xs border-2 border-[#1c1b1b] neo-shadow-sm flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0"
              >
                <span className="material-symbols-outlined text-base">add_circle</span>
                Tambah Produk Baru
              </button>
            </div>

            {/* Price Range Inputs & Reset */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#1c1b1b]/10 dark:border-[#484554]/60 text-xs">
              <span className="font-bold text-[#494551] dark:text-[#cbc4d1] flex items-center gap-1">
                <span className="material-symbols-outlined text-sm">payments</span>
                Rentang Harga:
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={productMinPrice}
                  onChange={(e) => {
                    const nextMin = e.target.value;
                    setProductMinPrice(nextMin);
                    setProductPricePreset(nextMin || productMaxPrice ? 'custom' : 'all');
                  }}
                  placeholder="Min (Rp)"
                  className="w-28 px-2.5 py-1.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] text-xs font-semibold tabular-nums"
                />
                <span className="font-bold text-[#494551] dark:text-[#cbc4d1]">–</span>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={productMaxPrice}
                  onChange={(e) => {
                    const nextMax = e.target.value;
                    setProductMaxPrice(nextMax);
                    setProductPricePreset(productMinPrice || nextMax ? 'custom' : 'all');
                  }}
                  placeholder="Max (Rp)"
                  className="w-28 px-2.5 py-1.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] text-xs font-semibold tabular-nums"
                />
              </div>

              {(productSearch || productCatFilter !== 'all' || productMinPrice || productMaxPrice || lowStockOnly) && (
                <button
                  type="button"
                  onClick={() => {
                    setProductSearch('');
                    setProductCatFilter('all');
                    setProductPricePreset('all');
                    setProductMinPrice('');
                    setProductMaxPrice('');
                    setLowStockOnly(false);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-100 text-rose-900 border border-[#1c1b1b] text-[11px] font-bold flex items-center gap-1 cursor-pointer ml-auto"
                >
                  <span className="material-symbols-outlined text-sm">filter_alt_off</span>
                  Reset Filter
                </button>
              )}
            </div>
          </div>

          {/* Product Status Filter Tabs: Published / Draft / Trash / Semua */}
          <div className="flex items-center gap-2 flex-wrap">
            {(
              [
                { id: 'published', label: 'Published', count: productStatusCounts.published, activeClass: 'bg-emerald-300 text-emerald-950' },
                { id: 'draft', label: 'Draft', count: productStatusCounts.draft, activeClass: 'bg-[#ffe081] text-[#231b00]' },
                { id: 'trash', label: 'Trash', count: productStatusCounts.trash, activeClass: 'bg-rose-200 text-rose-950' },
                { id: 'all', label: 'Semua', count: productStatusCounts.all, activeClass: 'bg-[#eaddff] text-[#22055d]' },
              ] as const
            ).map((stTab) => {
              const isActive = productStatusFilter === stTab.id;
              return (
                <button
                  key={stTab.id}
                  type="button"
                  onClick={() => setProductStatusFilter(stTab.id)}
                  className={`neo-btn px-3.5 py-2 rounded-xl border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-bold flex items-center gap-2 cursor-pointer ${
                    isActive
                      ? `${stTab.activeClass} neo-shadow-sm`
                      : 'bg-white dark:bg-[#25242d] text-[#1c1b1b] dark:text-[#f5f3f7]'
                  }`}
                >
                  <span>{stTab.label}</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-white/80 dark:bg-[#1b1a22] text-[#1c1b1b] dark:text-[#f5f3f7] border border-[#1c1b1b]/30 text-[10px] font-extrabold tabular-nums">
                    {stTab.count}
                  </span>
                </button>
              );
            })}
            <div className="flex items-center gap-2 flex-wrap ml-auto">
              {/* View Mode Switcher: 3 Kolom / 2 Kolom / Detail List */}
              <div
                role="group"
                aria-label="Pilihan tampilan produk"
                className="inline-flex items-center rounded-xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] p-0.5 gap-0.5"
              >
                {(
                  [
                    { id: 'grid-3', label: '3 Kolom', icon: 'grid_view' },
                    { id: 'grid-2', label: '2 Kolom', icon: 'view_agenda' },
                    { id: 'list', label: 'Detail List', icon: 'view_list' },
                  ] as const
                ).map((mode) => {
                  const activeView = productViewMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setProductViewMode(mode.id)}
                      title={`Tampilan ${mode.label}`}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                        activeView
                          ? 'bg-[#674ba7] dark:bg-[#d0bcff] text-white dark:text-[#22055d]'
                          : 'text-[#1c1b1b] dark:text-[#f5f3f7] hover:bg-[#f6f3f2] dark:hover:bg-[#32303d]'
                      }`}
                    >
                      <span className="material-symbols-outlined text-sm">{mode.icon}</span>
                      <span className="hidden sm:inline">{mode.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setLowStockOnly((prev) => !prev)}
                className={`neo-btn px-3.5 py-2 rounded-xl border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  lowStockOnly
                    ? 'bg-[#fe8eb7] text-[#3e0020] neo-shadow-sm'
                    : 'bg-white dark:bg-[#25242d] text-[#9b3e64] dark:text-[#fe8eb7]'
                }`}
              >
                <span className="material-symbols-outlined text-sm">warning</span>
                <span>Stok Menipis (&lt;5)</span>
                <span className="px-1.5 py-0.5 rounded-full bg-white/80 dark:bg-[#1b1a22] text-[#1c1b1b] dark:text-[#f5f3f7] border border-[#1c1b1b]/30 text-[10px] font-extrabold tabular-nums">
                  {analytics.lowStockProducts.length}
                </span>
              </button>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] text-center text-sm text-[#494551] dark:text-[#cbc4d1]">
              Tidak ada produk dengan status <strong>{productStatusFilter}</strong>.
            </div>
          ) : productViewMode === 'list' ? (
            <div className="space-y-3">
              {filteredProducts.map((prod) => {
                const prodStatus = prod.status || 'published';
                return (
                  <div
                    key={prod.id}
                    className="p-4 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                      <img
                        src={prod.imageUrl}
                        alt={prod.shortTitle}
                        referrerPolicy="no-referrer"
                        className="w-20 h-20 rounded-xl object-cover border-2 border-[#1c1b1b] shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-extrabold text-[#674ba7] dark:text-[#d0bcff] uppercase">
                            {prod.categoryLabel}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border border-[#1c1b1b] capitalize ${
                              prodStatus === 'published'
                                ? 'bg-emerald-200 text-emerald-950'
                                : prodStatus === 'draft'
                                ? 'bg-[#ffe081] text-[#231b00]'
                                : 'bg-rose-200 text-rose-950'
                            }`}
                          >
                            {prodStatus}
                          </span>
                          {prod.isTrending && (
                            <span className="px-2 py-0.5 rounded-full bg-[#eaddff] text-[#22055d] border border-[#1c1b1b] text-[10px] font-bold">
                              Trending
                            </span>
                          )}
                          {prod.isNewArrival && (
                            <span className="px-2 py-0.5 rounded-full bg-[#ffd9e3] text-[#3e0020] border border-[#1c1b1b] text-[10px] font-bold">
                              New
                            </span>
                          )}
                          {prod.isPreOrder && (
                            <span className="px-2 py-0.5 rounded-full bg-sky-200 text-sky-950 border border-[#1c1b1b] text-[10px] font-bold">
                              PO
                            </span>
                          )}
                        </div>
                        <h3 className="font-headline font-bold text-sm sm:text-base truncate">
                          {prod.title || prod.shortTitle}
                        </h3>
                        <p className="text-xs text-[#494551] dark:text-[#cbc4d1] truncate">
                          {prod.shortSubtitle || `Slug: ${prod.slug}`}
                        </p>
                        <div className="flex items-center gap-3 flex-wrap pt-0.5">
                          <span className="text-xs sm:text-sm font-extrabold text-[#1c1b1b] dark:text-[#f5f3f7] tabular-nums">
                            {formatIDR(prod.price)}
                          </span>
                          {prod.compareAtPrice && (
                            <span className="text-[11px] line-through text-[#494551] dark:text-[#cbc4d1] tabular-nums">
                              {formatIDR(prod.compareAtPrice)}
                            </span>
                          )}
                          {prod.colorVariants && prod.colorVariants.length > 0 && (
                            <span className="text-[11px] text-[#494551] dark:text-[#cbc4d1]">
                              · {prod.colorVariants.length} varian
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap lg:flex-nowrap items-center justify-between lg:justify-end gap-2.5 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#1c1b1b]/15 dark:border-[#484554] shrink-0">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStockAdjust(prod, -1)}
                          className="w-7 h-7 rounded-lg bg-[#f0eded] dark:bg-[#353440] border border-[#1c1b1b] font-bold text-xs cursor-pointer"
                        >
                          -
                        </button>
                        <span className={`text-xs font-extrabold tabular-nums px-1.5 ${prod.stock < 5 ? 'text-[#9b3e64] dark:text-[#fe8eb7]' : ''}`}>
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

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => router.push(`/admin/products/${prod.id}/edit`)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#ffe081] text-[#231b00] border border-[#1c1b1b] text-[11px] font-bold cursor-pointer"
                        >
                          Edit
                        </button>
                        {prodStatus !== 'published' && (
                          <button
                            type="button"
                            onClick={() => handleProductStatusChange(prod, 'published')}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-200 text-emerald-950 border border-[#1c1b1b] text-[11px] font-bold cursor-pointer"
                          >
                            Publish
                          </button>
                        )}
                        {prodStatus !== 'draft' && (
                          <button
                            type="button"
                            onClick={() => handleProductStatusChange(prod, 'draft')}
                            className="px-2.5 py-1.5 rounded-lg bg-[#f0eded] dark:bg-[#353440] text-[#1c1b1b] dark:text-[#f5f3f7] border border-[#1c1b1b] text-[11px] font-bold cursor-pointer"
                          >
                            {prodStatus === 'trash' ? 'Pulihkan ke Draft' : 'Jadikan Draft'}
                          </button>
                        )}
                        {prodStatus !== 'trash' ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(prod, false)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-100 text-rose-900 border border-[#1c1b1b] text-[11px] font-bold cursor-pointer"
                          >
                            Trash
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(prod, true)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-500 text-white border border-[#1c1b1b] text-[11px] font-bold cursor-pointer"
                          >
                            Hapus Permanen
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
          <div
            className={`grid grid-cols-1 gap-4 ${
              productViewMode === 'grid-2' ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {filteredProducts.map((prod) => {
              const prodStatus = prod.status || 'published';
              return (
              <div
                key={prod.id}
                className="p-4 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3.5">
                  <img
                    src={prod.imageUrl}
                    alt={prod.shortTitle}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-xl object-cover border border-[#1c1b1b] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10px] font-extrabold text-[#674ba7] dark:text-[#d0bcff] uppercase truncate">
                        {prod.categoryLabel}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border border-[#1c1b1b] shrink-0 capitalize ${
                          prodStatus === 'published'
                            ? 'bg-emerald-200 text-emerald-950'
                            : prodStatus === 'draft'
                            ? 'bg-[#ffe081] text-[#231b00]'
                            : 'bg-rose-200 text-rose-950'
                        }`}
                      >
                        {prodStatus}
                      </span>
                    </div>
                    <h3 className="font-headline font-bold text-sm truncate mt-0.5">
                      {prod.shortTitle}
                    </h3>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <p className="text-xs font-extrabold text-[#1c1b1b] dark:text-[#f5f3f7] tabular-nums">
                        {formatIDR(prod.price)}
                      </p>
                      {prod.compareAtPrice && (
                        <span className="text-[10px] line-through text-[#494551]">
                          {formatIDR(prod.compareAtPrice)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#1c1b1b]/15 dark:border-[#484554] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleStockAdjust(prod, -1)}
                        className="w-7 h-7 rounded-lg bg-[#f0eded] dark:bg-[#353440] border border-[#1c1b1b] font-bold text-xs cursor-pointer"
                      >
                        -
                      </button>
                      <span className={`text-xs font-extrabold tabular-nums px-1 ${prod.stock < 5 ? 'text-[#9b3e64] dark:text-[#fe8eb7]' : ''}`}>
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

                    <button
                      type="button"
                      onClick={() => router.push(`/admin/products/${prod.id}/edit`)}
                      className="px-2.5 py-1 rounded-lg bg-[#ffe081] text-[#231b00] border border-[#1c1b1b] text-[11px] font-bold cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>

                  {/* Status Actions: Published / Draft / Trash */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {prodStatus !== 'published' && (
                      <button
                        type="button"
                        onClick={() => handleProductStatusChange(prod, 'published')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-200 text-emerald-950 border border-[#1c1b1b] text-[11px] font-bold cursor-pointer"
                      >
                        Publish
                      </button>
                    )}
                    {prodStatus !== 'draft' && (
                      <button
                        type="button"
                        onClick={() => handleProductStatusChange(prod, 'draft')}
                        className="px-2.5 py-1 rounded-lg bg-[#f0eded] dark:bg-[#353440] text-[#1c1b1b] dark:text-[#f5f3f7] border border-[#1c1b1b] text-[11px] font-bold cursor-pointer"
                      >
                        {prodStatus === 'trash' ? 'Pulihkan ke Draft' : 'Jadikan Draft'}
                      </button>
                    )}
                    {prodStatus !== 'trash' ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(prod, false)}
                        className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-900 border border-[#1c1b1b] text-[11px] font-bold cursor-pointer ml-auto"
                      >
                        Trash
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(prod, true)}
                        className="px-2.5 py-1 rounded-lg bg-rose-500 text-white border border-[#1c1b1b] text-[11px] font-bold cursor-pointer ml-auto"
                      >
                        Hapus Permanen
                      </button>
                    )}
                  </div>
                </div>
              </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* TAB 4: VOUCHERS */}
      {tab === 'vouchers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateVoucher}
            className="lg:col-span-4 p-5 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-4"
          >
            <h2 className="font-headline font-bold text-lg">Buat Voucher Promo</h2>
            <div>
              <label className="block text-xs font-bold mb-1">Kode Voucher</label>
              <input
                type="text"
                required
                value={voucherForm.code}
                onChange={(e) => setVoucherForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                placeholder="Contoh: MAYURIEN20"
                className="w-full px-3.5 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] text-xs font-bold uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Nominal Diskon (Rp)</label>
              <input
                type="number"
                required
                min={1000}
                value={voucherForm.discount}
                onChange={(e) => setVoucherForm((p) => ({ ...p, discount: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] text-xs font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Minimal Belanja (Rp)</label>
              <input
                type="number"
                required
                min={0}
                value={voucherForm.min_spend}
                onChange={(e) => setVoucherForm((p) => ({ ...p, min_spend: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] text-xs font-bold tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="neo-btn w-full py-2.5 rounded-xl bg-[#674ba7] text-white font-headline font-bold text-xs border-2 border-[#1c1b1b] neo-shadow-sm cursor-pointer"
            >
              Simpan Voucher Baru
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {vouchers.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] text-center text-sm text-[#494551]">
                Belum ada voucher di database Supabase.
              </div>
            ) : (
              vouchers.map((v) => (
                <div
                  key={v.id}
                  className="p-4 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 rounded-lg bg-[#ffe081] text-[#231b00] border border-[#1c1b1b] font-headline font-bold text-sm">
                        {v.code}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border border-[#1c1b1b] ${
                          v.is_active ? 'bg-emerald-200 text-emerald-950' : 'bg-stone-200 text-stone-700'
                        }`}
                      >
                        {v.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                    <p className="text-xs font-semibold mt-1.5 text-[#494551] dark:text-[#cbc4d1]">
                      Potongan <strong>{formatIDR(v.discount)}</strong> · Min. belanja {formatIDR(v.min_spend)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleVoucher(v)}
                      className="px-3 py-1.5 rounded-xl bg-[#eaddff] text-[#22055d] border border-[#1c1b1b] text-xs font-bold cursor-pointer"
                    >
                      {v.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteVoucher(v)}
                      className="px-3 py-1.5 rounded-xl bg-rose-100 text-rose-900 border border-[#1c1b1b] text-xs font-bold cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: CUSTOMERS */}
      {tab === 'customers' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm flex items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <span className="material-symbols-outlined text-base absolute left-3 top-2.5 text-[#494551]">
                search
              </span>
              <input
                type="search"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Cari nama, email, atau tier pelanggan..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] text-xs font-semibold"
              />
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-xs font-bold text-[#494551] dark:text-[#cbc4d1]">
                Total: {filteredCustomers.length} Pelanggan
              </span>
              <button
                type="button"
                onClick={() => openCreateAccountModal('customer')}
                className="neo-btn px-4 py-2 rounded-xl bg-[#674ba7] text-white border-2 border-[#1c1b1b] font-bold text-xs flex items-center gap-1.5 neo-shadow-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">person_add</span>
                Tambah Pelanggan
              </button>
            </div>
          </div>

          {filteredCustomers.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] text-center text-sm text-[#494551] dark:text-[#cbc4d1]">
              Belum ada akun pelanggan yang cocok.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredCustomers.map(renderAccountCard)}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: ADMINS (Super Admin Only - Detailed List) */}
      {isSuperAdmin && tab === 'admins' && (
        <div className="space-y-6">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <span className="material-symbols-outlined text-base absolute left-3 top-2.5 text-[#494551]">
                search
              </span>
              <input
                type="search"
                value={adminSearch}
                onChange={(e) => setAdminSearch(e.target.value)}
                placeholder="Cari nama, email, atau tier pengelola..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] text-xs font-semibold"
              />
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-xs font-bold text-[#494551] dark:text-[#cbc4d1]">
                Total: {filteredAdmins.length} Pengelola
              </span>
              <button
                type="button"
                onClick={() => openCreateAccountModal('admin')}
                className="neo-btn px-4 py-2 rounded-xl bg-[#a584ff] text-[#1c1b1b] border-2 border-[#1c1b1b] font-bold text-xs flex items-center gap-1.5 neo-shadow-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">add_moderator</span>
                Tambah Admin
              </button>
            </div>
          </div>

          {[
            {
              key: 'super-admin',
              title: 'Super Admin',
              subtitle:
                'Memiliki seluruh hak Admin Toko ditambah wewenang untuk menambah, mengubah, dan menghapus akun pengelola.',
              icon: 'shield_person',
              badgeClass: 'bg-[#674ba7] text-white',
              items: superAdminList,
              emptyText: 'Belum ada akun Super Admin yang cocok.',
            },
            {
              key: 'admin-toko',
              title: 'Admin Toko',
              subtitle:
                'Dapat mengelola produk, stok, pesanan, voucher, dan pelanggan tanpa akses pengelolaan akun admin.',
              icon: 'manage_accounts',
              badgeClass: 'bg-[#eaddff] text-[#22055d]',
              items: storeAdminList,
              emptyText: 'Belum ada akun Admin Toko yang cocok.',
            },
          ].map((section) => (
            <section key={section.key} className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-1">
                <div>
                  <h2 className="font-headline font-bold text-base flex items-center gap-2">
                    <span className="material-symbols-outlined text-[#674ba7] dark:text-[#d0bcff]">
                      {section.icon}
                    </span>
                    <span>{section.title}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#eaddff] text-[#22055d] border border-[#1c1b1b] text-[11px] font-extrabold tabular-nums">
                      {section.items.length}
                    </span>
                  </h2>
                  <p className="text-xs text-[#494551] dark:text-[#cbc4d1] mt-0.5">
                    {section.subtitle}
                  </p>
                </div>
              </div>

              {section.items.length === 0 ? (
                <div className="p-6 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] text-center text-xs text-[#494551] dark:text-[#cbc4d1]">
                  {section.emptyText}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {section.items.map((cust) => {
                    const isSelf = cust.id === currentUser?.id;
                    const joinedDate = cust.created_at
                      ? new Date(cust.created_at).toLocaleDateString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })
                      : null;

                    return (
                      <div
                        key={cust.id}
                        className="p-4 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                          <div className="w-11 h-11 rounded-xl bg-[#eaddff] dark:bg-[#4f348d] text-[#22055d] dark:text-[#eaddff] border-2 border-[#1c1b1b] flex items-center justify-center font-headline font-bold text-base shrink-0">
                            {(cust.full_name || 'A').slice(0, 1).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-headline font-bold text-sm truncate">
                                {cust.full_name}
                              </h3>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border border-[#1c1b1b] uppercase ${section.badgeClass}`}
                              >
                                {cust.tier || section.title}
                              </span>
                              {isSelf && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-950 border border-[#1c1b1b] text-[10px] font-bold">
                                  Akun Anda
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#494551] dark:text-[#cbc4d1]">
                              <span className="flex items-center gap-1 truncate">
                                <span className="material-symbols-outlined text-sm">mail</span>
                                {cust.email}
                              </span>
                              {cust.phone && (
                                <span className="flex items-center gap-1">
                                  <span className="material-symbols-outlined text-sm">call</span>
                                  {cust.phone}
                                </span>
                              )}
                              {joinedDate && (
                                <span className="flex items-center gap-1">
                                  <span className="material-symbols-outlined text-sm">calendar_today</span>
                                  Bergabung {joinedDate}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#1c1b1b]/15 dark:border-[#484554] shrink-0">
                          <span className="px-2.5 py-1 rounded-full bg-[#ffe081] text-[#231b00] border border-[#1c1b1b] text-xs font-bold tabular-nums">
                            ✨ {cust.points.toLocaleString('id-ID')} Poin
                          </span>

                          {isSelf ? (
                            <span className="px-2.5 py-1 rounded-lg bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b]/20 text-[11px] font-bold text-[#494551] dark:text-[#cbc4d1]">
                              {cust.tier}
                            </span>
                          ) : (
                            <select
                              value={cust.tier}
                              onChange={(e) =>
                                handleUpdateCustomer(cust, { tier: e.target.value })
                              }
                              aria-label={`Ubah tier ${cust.full_name}`}
                              className="px-2.5 py-1 rounded-lg bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b] text-[11px] font-bold cursor-pointer"
                            >
                              <option value="Super Admin">Super Admin</option>
                              <option value="Admin Toko">Admin Toko</option>
                            </select>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateCustomer(cust, { points: cust.points + 100 })
                            }
                            className="px-2.5 py-1 rounded-lg bg-[#ffd9e3] text-[#3e0020] border border-[#1c1b1b] text-[11px] font-bold cursor-pointer"
                          >
                            +100 Poin
                          </button>

                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => handleDeleteAdmin(cust)}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white border border-[#1c1b1b] text-[11px] font-bold cursor-pointer"
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
        </div>
      </div>

      {/* MODAL: ORDER DETAIL */}
      {selectedOrder && (
        <div
          onClick={() => setSelectedOrder(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full bg-white dark:bg-[#25242d] rounded-3xl border-2 border-[#1c1b1b] neo-shadow-lg p-6 space-y-4 relative my-8"
          >
            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b] flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">close</span>
            </button>

            <div>
              <h2 className="font-headline text-xl font-bold text-[#674ba7] dark:text-[#d0bcff]">
                Detail Pesanan {selectedOrder.orderId}
              </h2>
              <p className="text-xs text-[#494551] dark:text-[#cbc4d1]">
                Resi: {selectedOrder.trackingNumber} · Estimasi: {selectedOrder.estimatedArrival}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b]/20 text-xs space-y-1">
              <p className="font-bold">{selectedOrder.customer?.fullName} ({selectedOrder.customer?.phone})</p>
              <p>{selectedOrder.customer?.email}</p>
              <p>
                {selectedOrder.customer?.address}, {selectedOrder.customer?.district},{' '}
                {selectedOrder.customer?.city}, {selectedOrder.customer?.province}{' '}
                {selectedOrder.customer?.postalCode}
              </p>
              {selectedOrder.customer?.courierNote && (
                <p className="italic text-[#9b3e64] dark:text-[#fe8eb7]">
                  Catatan: {selectedOrder.customer.courierNote}
                </p>
              )}
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto">
              {selectedOrder.items.map((item, idx) => (
                <div
                  key={`${item.productId}-${idx}`}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold truncate">{item.title}</p>
                    <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1]">
                      {item.variantLabel} · {item.quantity}x @ {formatIDR(item.price)}
                    </p>
                  </div>
                  <strong className="tabular-nums shrink-0">
                    {formatIDR(item.price * item.quantity)}
                  </strong>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#1c1b1b]/20 text-xs space-y-1">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="tabular-nums font-bold">{formatIDR(selectedOrder.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Ongkos Kirim ({selectedOrder.shippingMethodId})</span>
                <span className="tabular-nums font-bold">{formatIDR(selectedOrder.shippingCost)}</span>
              </div>
              {selectedOrder.voucherDiscount > 0 && (
                <div className="flex justify-between text-[#9b3e64] dark:text-[#fe8eb7] font-bold">
                  <span>Voucher ({selectedOrder.voucherCode})</span>
                  <span className="tabular-nums">-{formatIDR(selectedOrder.voucherDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-extrabold pt-1">
                <span>Total Tagihan</span>
                <span className="text-[#674ba7] dark:text-[#d0bcff] tabular-nums">
                  {formatIDR(selectedOrder.grandTotal)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH PELANGGAN / ADMIN MANUAL */}
      {accountModalRole && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isCreatingAccount && setAccountModalRole(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#674ba7] dark:text-[#a584ff]">
                  {accountModalRole === 'admin' ? 'add_moderator' : 'person_add'}
                </span>
                <h2 className="font-headline font-extrabold text-lg">
                  {accountModalRole === 'admin' ? 'Tambah Admin Manual' : 'Tambah Pelanggan Manual'}
                </h2>
              </div>
              <button
                type="button"
                disabled={isCreatingAccount}
                onClick={() => setAccountModalRole(null)}
                className="p-1.5 rounded-lg border border-[#1c1b1b]/20 text-[#494551] dark:text-[#cbc4d1] hover:bg-[#f6f3f2] dark:hover:bg-[#1b1a22] cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={accountForm.fullName}
                  onChange={(e) => setAccountForm({ ...accountForm, fullName: e.target.value })}
                  placeholder={accountModalRole === 'admin' ? 'Contoh: Staff Gudang 1' : 'Contoh: Budi Santoso'}
                  className="w-full px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={accountForm.email}
                  onChange={(e) => setAccountForm({ ...accountForm, email: e.target.value })}
                  placeholder="nama@email.com"
                  className="w-full px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Password *</label>
                <div className="relative">
                  <input
                    type={showAccountPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={accountForm.password}
                    onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })}
                    placeholder="Minimal 6 karakter"
                    className="w-full pl-3 pr-9 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAccountPassword((prev) => !prev)}
                    className="absolute right-2.5 top-2 text-[#494551] dark:text-[#cbc4d1] cursor-pointer"
                    title={showAccountPassword ? 'Sembunyikan password' : 'Lihat password'}
                  >
                    <span className="material-symbols-outlined text-base">
                      {showAccountPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">No. HP / WhatsApp</label>
                  <input
                    type="tel"
                    value={accountForm.phone}
                    onChange={(e) => setAccountForm({ ...accountForm, phone: e.target.value })}
                    placeholder="0812..."
                    className="w-full px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Tier</label>
                  <select
                    value={accountForm.tier}
                    onChange={(e) => setAccountForm({ ...accountForm, tier: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] font-bold"
                  >
                    {accountModalRole === 'admin' ? (
                      <>
                        <option value="Super Admin">Super Admin</option>
                        <option value="Admin Toko">Admin Toko</option>
                      </>
                    ) : (
                      <>
                        <option value="Member Reguler">Member Reguler</option>
                        <option value="VIP Member">VIP Member</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              {accountModalRole === 'customer' && (
                <div>
                  <label className="block font-bold mb-1">Poin Awal</label>
                  <input
                    type="number"
                    min={0}
                    value={accountForm.points}
                    onChange={(e) => setAccountForm({ ...accountForm, points: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] font-semibold"
                  />
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isCreatingAccount}
                  onClick={() => setAccountModalRole(null)}
                  className="px-4 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isCreatingAccount}
                  className="neo-btn px-4 py-2 rounded-xl bg-[#674ba7] text-white border-2 border-[#1c1b1b] font-bold neo-shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {isCreatingAccount
                    ? 'Menyimpan...'
                    : accountModalRole === 'admin'
                    ? 'Buat Akun Admin'
                    : 'Buat Akun Pelanggan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
