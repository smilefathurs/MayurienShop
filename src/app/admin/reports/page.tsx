'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { OrderRecord, useShop } from '@/context/ShopContext';
import {
  formatIDR,
  PAYMENT_OPTIONS,
  Product,
  PRODUCTS,
  SHIPPING_OPTIONS,
} from '@/data/products';
import { api } from '@/services/api';
import { generateDummyReportOrders } from '@/data/dummyReportOrders';
import { AdminSidebar } from '@/components/AdminSidebar';

type PeriodPreset = 'all' | 'today' | '7d' | '30d' | 'month' | 'custom';

interface VoucherRow {
  id: string;
  code: string;
  discount: number;
  min_spend: number;
  is_active: boolean;
}

interface CustomerRow {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: 'customer' | 'admin';
  points: number;
  tier: string;
}

interface SavedInsight {
  id: string;
  createdAt: string;
  periodLabel: string;
  isDummy: boolean;
  netRevenue: number;
  totalOrders: number;
  insight: string;
}

const SAVED_INSIGHTS_KEY = 'mayurien_saved_ai_insights_v1';

export default function AdminReportsPage() {
  const router = useRouter();
  const { currentUser, userOrders, setIsAuthModalOpen, logout, showToast } = useShop();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [orders, setOrders] = useState<OrderRecord[]>(userOrders);
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [vouchers, setVouchers] = useState<VoucherRow[]>([]);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);

  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [aiInsight, setAiInsight] = useState<string>('');
  const [isGeneratingInsight, setIsGeneratingInsight] = useState(false);
  const [savedInsights, setSavedInsights] = useState<SavedInsight[]>([]);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [useDummyData, setUseDummyData] = useState(false);
  const [hasCheckedRealOrders, setHasCheckedRealOrders] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVED_INSIGHTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSavedInsights(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const isAdminUser = Boolean(
    currentUser &&
      (currentUser.role === 'admin' ||
        currentUser.role === 'super_admin' ||
        currentUser.tier?.toLowerCase() === 'super admin')
  );

  const isSuperAdmin = Boolean(
    currentUser &&
      (currentUser.role === 'super_admin' ||
        (currentUser.role === 'admin' &&
          currentUser.tier?.toLowerCase() === 'super admin'))
  );

  const fetchReportData = useCallback(async () => {
    if (!isAdminUser) return;
    setIsRefreshing(true);
    try {
      const [ordRes, prodRes, vouchRes, usrRes] = await Promise.all([
        api.orders.list().catch(() => ({ success: false, orders: [] })),
        api.products
          .list({ limit: 100, includeAll: true })
          .catch(() => ({ success: false, products: [] })),
        api.vouchers.listAll().catch(() => ({ success: false, vouchers: [] })),
        api.admin.listUsers().catch(() => ({ success: false, users: [] })),
      ]);

      if (ordRes.success && ordRes.orders) {
        setOrders(ordRes.orders);
        if (!hasCheckedRealOrders) {
          setHasCheckedRealOrders(true);
          if (ordRes.orders.length === 0) {
            setUseDummyData(true);
          }
        }
      }
      if (prodRes.success && prodRes.products?.length > 0) setProducts(prodRes.products);
      if (vouchRes.success && vouchRes.vouchers) setVouchers(vouchRes.vouchers);
      if (usrRes.success && usrRes.users) setCustomers(usrRes.users);
    } finally {
      setIsRefreshing(false);
    }
  }, [isAdminUser]);

  useEffect(() => {
    setOrders(userOrders);
  }, [userOrders]);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  const periodLabel = useMemo(() => {
    switch (periodPreset) {
      case 'today':
        return 'Hari Ini';
      case '7d':
        return '7 Hari Terakhir';
      case '30d':
        return '30 Hari Terakhir';
      case 'month':
        return 'Bulan Ini';
      case 'custom':
        return customStart || customEnd
          ? `${customStart || '...'} s/d ${customEnd || '...'}`
          : 'Rentang Kustom';
      default:
        return 'Semua Waktu';
    }
  }, [periodPreset, customStart, customEnd]);

  const dummyOrders = useMemo(
    () => generateDummyReportOrders(products),
    [products]
  );

  const activeOrders = useMemo(
    () => (useDummyData ? dummyOrders : orders),
    [useDummyData, dummyOrders, orders]
  );

  const filteredOrders = useMemo(() => {
    if (periodPreset === 'all') return activeOrders;

    const now = new Date();
    let startMs: number | null = null;
    let endMs: number | null = null;

    if (periodPreset === 'today') {
      startMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    } else if (periodPreset === '7d') {
      startMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;
    } else if (periodPreset === '30d') {
      startMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;
    } else if (periodPreset === 'month') {
      startMs = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    } else if (periodPreset === 'custom') {
      if (customStart) startMs = new Date(`${customStart}T00:00:00`).getTime();
      if (customEnd) endMs = new Date(`${customEnd}T23:59:59`).getTime();
    }

    return activeOrders.filter((o) => {
      const t = new Date(o.createdAt).getTime();
      if (Number.isNaN(t)) return true;
      if (startMs !== null && t < startMs) return false;
      if (endMs !== null && t > endMs) return false;
      return true;
    });
  }, [activeOrders, periodPreset, customStart, customEnd]);

  const report = useMemo(() => {
    const validOrders = filteredOrders.filter((o) => o.status !== 'cancelled');
    const cancelledOrders = filteredOrders.filter((o) => o.status === 'cancelled');
    const completedOrders = filteredOrders.filter(
      (o) => o.status === 'paid' || o.status === 'packed' || o.status === 'shipped' || o.status === 'completed'
    );

    const grossRevenue = validOrders.reduce((s, o) => s + (o.subtotal || 0), 0);
    const totalDiscount = validOrders.reduce(
      (s, o) => s + (o.voucherDiscount || 0),
      0
    );
    const netRevenue = validOrders.reduce((s, o) => s + (o.grandTotal || 0), 0);
    const totalOrders = filteredOrders.length;
    const successRate =
      totalOrders > 0 ? (validOrders.length / totalOrders) * 100 : 0;
    const averageOrderValue =
      validOrders.length > 0 ? netRevenue / validOrders.length : 0;

    let totalUnitsSold = 0;
    const productSalesMap = new Map<
      string,
      { productId: string; title: string; units: number; revenue: number }
    >();
    const categorySalesMap = new Map<
      string,
      { category: string; units: number; revenue: number }
    >();
    const paymentMap = new Map<string, { id: string; count: number; revenue: number }>();
    const shippingMap = new Map<string, { id: string; count: number }>();
    const voucherUseMap = new Map<
      string,
      { code: string; uses: number; discountTotal: number; revenue: number }
    >();
    const customerSpendMap = new Map<
      string,
      { email: string; name: string; orders: number; spent: number }
    >();
    const dailyMap = new Map<string, { dateKey: string; label: string; revenue: number; orders: number }>();

    for (const o of validOrders) {
      const d = new Date(o.createdAt);
      const dateKey = Number.isNaN(d.getTime())
        ? 'unknown'
        : d.toISOString().slice(0, 10);
      const label = Number.isNaN(d.getTime())
        ? 'Lainnya'
        : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });

      const curDay = dailyMap.get(dateKey) || { dateKey, label, revenue: 0, orders: 0 };
      curDay.revenue += o.grandTotal || 0;
      curDay.orders += 1;
      dailyMap.set(dateKey, curDay);

      // Payment & Shipping
      const payId = o.paymentMethodId || 'other';
      const curPay = paymentMap.get(payId) || { id: payId, count: 0, revenue: 0 };
      curPay.count += 1;
      curPay.revenue += o.grandTotal || 0;
      paymentMap.set(payId, curPay);

      const shipId = o.shippingMethodId || 'other';
      const curShip = shippingMap.get(shipId) || { id: shipId, count: 0 };
      curShip.count += 1;
      shippingMap.set(shipId, curShip);

      // Vouchers
      if (o.voucherCode) {
        const code = o.voucherCode.toUpperCase();
        const curV = voucherUseMap.get(code) || {
          code,
          uses: 0,
          discountTotal: 0,
          revenue: 0,
        };
        curV.uses += 1;
        curV.discountTotal += o.voucherDiscount || 0;
        curV.revenue += o.grandTotal || 0;
        voucherUseMap.set(code, curV);
      }

      // Customer Spend
      const cEmail = (o.customer?.email || 'guest').toLowerCase();
      const curC = customerSpendMap.get(cEmail) || {
        email: o.customer?.email || 'Guest',
        name: o.customer?.fullName || 'Pelanggan',
        orders: 0,
        spent: 0,
      };
      curC.orders += 1;
      curC.spent += o.grandTotal || 0;
      customerSpendMap.set(cEmail, curC);

      // Items
      for (const it of o.items || []) {
        const qty = it.quantity || 0;
        const lineRev = (it.price || 0) * qty;
        totalUnitsSold += qty;

        const pKey = it.productId || it.slug || it.title;
        const curP = productSalesMap.get(pKey) || {
          productId: it.productId,
          title: it.title,
          units: 0,
          revenue: 0,
        };
        curP.units += qty;
        curP.revenue += lineRev;
        productSalesMap.set(pKey, curP);

        const catName = it.categoryLabel || 'LAINNYA';
        const curCat = categorySalesMap.get(catName) || {
          category: catName,
          units: 0,
          revenue: 0,
        };
        curCat.units += qty;
        curCat.revenue += lineRev;
        categorySalesMap.set(catName, curCat);
      }
    }

    const avgItemsPerOrder =
      validOrders.length > 0 ? totalUnitsSold / validOrders.length : 0;

    const uniqueCustomers = customerSpendMap.size;
    const repeatCustomers = Array.from(customerSpendMap.values()).filter(
      (c) => c.orders > 1
    ).length;
    const repeatCustomerRate =
      uniqueCustomers > 0 ? (repeatCustomers / uniqueCustomers) * 100 : 0;

    // Enrich product performance with live catalog
    const publishedProducts = products.filter(
      (p) => (p.status || 'published') === 'published'
    );

    const bestSellers = Array.from(productSalesMap.values())
      .map((entry) => {
        const prod = products.find(
          (p) => p.id === entry.productId || p.title === entry.title
        );
        return {
          id: prod?.id || entry.productId,
          slug: prod?.slug || '',
          name: prod?.shortTitle || entry.title,
          imageUrl: prod?.imageUrl || '',
          stock: prod?.stock ?? 0,
          units: entry.units,
          revenue: entry.revenue,
        };
      })
      .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
      .slice(0, 8);

    const slowMovingProducts = publishedProducts
      .map((p) => {
        const sold =
          productSalesMap.get(p.id)?.units ??
          productSalesMap.get(p.slug)?.units ??
          0;
        return {
          id: p.id,
          slug: p.slug,
          name: p.shortTitle,
          imageUrl: p.imageUrl,
          stock: p.stock,
          units: sold,
          price: p.price,
        };
      })
      .filter((p) => p.stock > 0)
      .sort((a, b) => a.units - b.units || b.stock - a.stock)
      .slice(0, 6);

    const lowStockProducts = publishedProducts
      .filter((p) => p.stock < 5)
      .sort((a, b) => a.stock - b.stock);

    const dailyTrend = Array.from(dailyMap.values())
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
      .slice(-14);

    const topCategories = Array.from(categorySalesMap.values()).sort(
      (a, b) => b.revenue - a.revenue
    );

    const paymentStats = Array.from(paymentMap.values())
      .map((p) => ({
        ...p,
        name:
          PAYMENT_OPTIONS.find((opt) => opt.id === p.id)?.name || p.id.toUpperCase(),
      }))
      .sort((a, b) => b.count - a.count);

    const shippingStats = Array.from(shippingMap.values())
      .map((s) => ({
        ...s,
        name:
          SHIPPING_OPTIONS.find((opt) => opt.id === s.id)?.name ||
          s.id.toUpperCase(),
      }))
      .sort((a, b) => b.count - a.count);

    const voucherStats = Array.from(voucherUseMap.values()).sort(
      (a, b) => b.uses - a.uses
    );

    const topCustomers = Array.from(customerSpendMap.values())
      .map((c) => {
        const profile = customers.find(
          (u) => u.email.toLowerCase() === c.email.toLowerCase()
        );
        return {
          ...c,
          tier: profile?.tier || 'Member Reguler',
        };
      })
      .sort((a, b) => b.spent - a.spent)
      .slice(0, 6);

    return {
      grossRevenue,
      netRevenue,
      totalDiscount,
      totalOrders,
      validOrders: validOrders.length,
      completedOrders: completedOrders.length,
      cancelledOrders: cancelledOrders.length,
      successRate,
      averageOrderValue,
      totalUnitsSold,
      avgItemsPerOrder,
      repeatCustomerRate,
      bestSellers,
      slowMovingProducts,
      lowStockProducts,
      dailyTrend,
      topCategories,
      paymentStats,
      shippingStats,
      voucherStats,
      topCustomers,
    };
  }, [filteredOrders, products, customers]);

  const handleExportCsv = () => {
    const rows: string[][] = [
      ['Laporan Penjualan MayurienShop', periodLabel],
      ['Diekspor pada', new Date().toLocaleString('id-ID')],
      [],
      ['Ringkasan KPI', 'Nilai'],
      ['Omzet Kotor (Rp)', String(report.grossRevenue)],
      ['Total Diskon Voucher (Rp)', String(report.totalDiscount)],
      ['Omzet Bersih (Rp)', String(report.netRevenue)],
      ['Total Pesanan', String(report.totalOrders)],
      ['Pesanan Valid', String(report.validOrders)],
      ['Pesanan Dibatalkan', String(report.cancelledOrders)],
      ['Rata-rata Nilai Order (Rp)', String(Math.round(report.averageOrderValue))],
      ['Total Unit Terjual (Pcs)', String(report.totalUnitsSold)],
      ['Repeat Customer Rate (%)', report.repeatCustomerRate.toFixed(1)],
      [],
      ['Order ID', 'Tanggal', 'Pelanggan', 'Email', 'Status', 'Voucher', 'Subtotal', 'Diskon', 'Grand Total'],
      ...filteredOrders.map((o) => [
        o.orderId,
        new Date(o.createdAt).toLocaleDateString('id-ID'),
        o.customer?.fullName || '',
        o.customer?.email || '',
        o.status || 'paid',
        o.voucherCode || '-',
        String(o.subtotal || 0),
        String(o.voucherDiscount || 0),
        String(o.grandTotal || 0),
      ]),
    ];

    const csvContent =
      '\uFEFF' +
      rows
        .map((r) =>
          r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
        )
        .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-penjualan-mayurienshop-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Export CSV Berhasil 📊', 'File laporan penjualan siap dibuka di Excel.');
  };

  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    try {
      const { jsPDF } = await import('jspdf');
      const autoTableModule = await import('jspdf-autotable');
      const autoTable = autoTableModule.default;

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const downloadTime = new Date().toLocaleString('id-ID', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      // Branded Header Banner
      doc.setFillColor(103, 75, 167); // #674ba7
      doc.rect(0, 0, pageWidth, 30, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text('MAYURIENSHOP', 14, 12);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'normal');
      doc.text('Laporan Penjualan & Insight Bisnis', 14, 19);
      doc.setFontSize(8.5);
      doc.text(`Diunduh pada: ${downloadTime}`, 14, 25);

      // Metadata Box
      doc.setTextColor(28, 27, 27);
      doc.setFillColor(246, 243, 242);
      doc.roundedRect(14, 35, pageWidth - 28, 16, 2, 2, 'F');
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text(`Periode: ${periodLabel}`, 18, 41.5);
      doc.text(
        `Sumber Data: ${useDummyData ? 'Simulasi Data Dummy (3 Bulan)' : 'Database Live Supabase'}`,
        18,
        47.5
      );
      doc.setFont('helvetica', 'normal');
      doc.text(`Admin: ${currentUser?.fullName || 'Admin'}`, pageWidth - 18, 41.5, {
        align: 'right',
      });
      doc.text(`Total Transaksi: ${report.totalOrders}`, pageWidth - 18, 47.5, {
        align: 'right',
      });

      let cursorY = 57;

      // 1. Ringkasan Kinerja Bisnis
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('1. Ringkasan Kinerja Bisnis', 14, cursorY);
      autoTable(doc, {
        startY: cursorY + 3,
        theme: 'grid',
        headStyles: { fillColor: [103, 75, 167], textColor: 255, fontSize: 9 },
        bodyStyles: { fontSize: 8.5, textColor: [28, 27, 27] },
        columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
        head: [['Indikator Kinerja (KPI)', 'Nilai']],
        body: [
          ['Omzet Kotor (Sebelum Voucher)', formatIDR(report.grossRevenue)],
          ['Total Subsidi Voucher', formatIDR(report.totalDiscount)],
          ['Omzet Bersih (Net Revenue)', formatIDR(report.netRevenue)],
          ['Total Pesanan (Valid / Batal)', `${report.totalOrders} (${report.validOrders} valid / ${report.cancelledOrders} batal)`],
          ['Tingkat Keberhasilan Pesanan', `${report.successRate.toFixed(1)}%`],
          ['Rata-rata Nilai Order (AOV)', formatIDR(Math.round(report.averageOrderValue))],
          ['Total Unit Terjual', `${report.totalUnitsSold} pcs (rata-rata ${report.avgItemsPerOrder.toFixed(1)} item/order)`],
          ['Repeat Customer Rate', `${report.repeatCustomerRate.toFixed(1)}%`],
        ],
      });

      cursorY = (doc as any).lastAutoTable.finalY + 8;

      // 2. Performa per Kategori
      if (report.topCategories.length > 0) {
        if (cursorY > 240) {
          doc.addPage();
          cursorY = 18;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.text('2. Performa Penjualan per Kategori', 14, cursorY);
        autoTable(doc, {
          startY: cursorY + 3,
          theme: 'striped',
          headStyles: { fillColor: [103, 75, 167], textColor: 255, fontSize: 9 },
          bodyStyles: { fontSize: 8.5 },
          columnStyles: {
            1: { halign: 'right' },
            2: { halign: 'right', fontStyle: 'bold' },
          },
          head: [['Kategori', 'Unit Terjual', 'Omzet']],
          body: report.topCategories.map((c) => [
            c.category,
            `${c.units} pcs`,
            formatIDR(c.revenue),
          ]),
        });
        cursorY = (doc as any).lastAutoTable.finalY + 8;
      }

      // 3. Produk Terlaris
      if (report.bestSellers.length > 0) {
        if (cursorY > 235) {
          doc.addPage();
          cursorY = 18;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.text('3. Produk Terlaris (Best Sellers)', 14, cursorY);
        autoTable(doc, {
          startY: cursorY + 3,
          theme: 'striped',
          headStyles: { fillColor: [103, 75, 167], textColor: 255, fontSize: 9 },
          bodyStyles: { fontSize: 8.5 },
          columnStyles: {
            0: { halign: 'center', cellWidth: 12 },
            2: { halign: 'right' },
            3: { halign: 'right' },
            4: { halign: 'right', fontStyle: 'bold' },
          },
          head: [['No', 'Nama Produk', 'Terjual', 'Sisa Stok', 'Omzet']],
          body: report.bestSellers.map((p, idx) => [
            String(idx + 1),
            p.name,
            `${p.units} pcs`,
            `${p.stock} pcs`,
            formatIDR(p.revenue),
          ]),
        });
        cursorY = (doc as any).lastAutoTable.finalY + 8;
      }

      // 4. Produk Slow-Moving & Stok Kritis
      if (report.slowMovingProducts.length > 0 || report.lowStockProducts.length > 0) {
        if (cursorY > 235) {
          doc.addPage();
          cursorY = 18;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.text('4. Inventaris: Slow-Moving & Stok Kritis (<5 pcs)', 14, cursorY);
        const invRows: string[][] = [
          ...report.lowStockProducts.map((p) => [
            p.shortTitle,
            'Stok Kritis',
            `${p.stock} pcs`,
          ]),
          ...report.slowMovingProducts.map((p) => [
            p.name,
            `Slow-Moving (${p.units} terjual)`,
            `${p.stock} pcs`,
          ]),
        ];
        autoTable(doc, {
          startY: cursorY + 3,
          theme: 'grid',
          headStyles: { fillColor: [155, 62, 100], textColor: 255, fontSize: 9 },
          bodyStyles: { fontSize: 8.5 },
          columnStyles: { 2: { halign: 'right', fontStyle: 'bold' } },
          head: [['Nama Produk', 'Status', 'Stok']],
          body: invRows,
        });
        cursorY = (doc as any).lastAutoTable.finalY + 8;
      }

      // 5. Efektivitas Voucher & Top Pelanggan
      if (report.voucherStats.length > 0 || report.topCustomers.length > 0) {
        if (cursorY > 230) {
          doc.addPage();
          cursorY = 18;
        }
        if (report.voucherStats.length > 0) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(11);
          doc.text('5. Efektivitas Voucher Promo', 14, cursorY);
          autoTable(doc, {
            startY: cursorY + 3,
            theme: 'striped',
            headStyles: { fillColor: [103, 75, 167], textColor: 255, fontSize: 9 },
            bodyStyles: { fontSize: 8.5 },
            columnStyles: {
              1: { halign: 'right' },
              2: { halign: 'right' },
              3: { halign: 'right', fontStyle: 'bold' },
            },
            head: [['Kode Voucher', 'Dipakai', 'Total Subsidi', 'Omzet Dihasilkan']],
            body: report.voucherStats.map((v) => [
              v.code,
              `${v.uses}x`,
              formatIDR(v.discountTotal),
              formatIDR(v.revenue),
            ]),
          });
          cursorY = (doc as any).lastAutoTable.finalY + 8;
        }

        if (report.topCustomers.length > 0) {
          if (cursorY > 235) {
            doc.addPage();
            cursorY = 18;
          }
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(11);
          doc.text('6. Top Pelanggan (VIP Spenders)', 14, cursorY);
          autoTable(doc, {
            startY: cursorY + 3,
            theme: 'striped',
            headStyles: { fillColor: [103, 75, 167], textColor: 255, fontSize: 9 },
            bodyStyles: { fontSize: 8.5 },
            columnStyles: {
              2: { halign: 'right' },
              3: { halign: 'right', fontStyle: 'bold' },
            },
            head: [['Nama Pelanggan', 'Email', 'Order', 'Total Belanja']],
            body: report.topCustomers.map((c) => [
              c.name,
              c.email,
              `${c.orders}x`,
              formatIDR(c.spent),
            ]),
          });
          cursorY = (doc as any).lastAutoTable.finalY + 8;
        }
      }

      // 6. Insight & Strategi Bisnis AI (jika tersedia)
      if (aiInsight.trim()) {
        if (cursorY > 220) {
          doc.addPage();
          cursorY = 18;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.text('Analisis & Strategi Penjualan AI', 14, cursorY);
        cursorY += 5;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        const lines = doc.splitTextToSize(aiInsight.trim(), pageWidth - 28);
        for (const line of lines) {
          if (cursorY > 278) {
            doc.addPage();
            cursorY = 18;
          }
          doc.text(line, 14, cursorY);
          cursorY += 4.5;
        }
      }

      // Page Footers with Download Timestamp
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(110, 110, 120);
        doc.text(
          `MayurienShop Seller Center · Diunduh: ${downloadTime}`,
          14,
          290
        );
        doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - 14, 290, {
          align: 'right',
        });
      }

      doc.save(
        `laporan-penjualan-mayurienshop-${new Date().toISOString().slice(0, 10)}.pdf`
      );
      showToast('PDF Berhasil Diunduh 📄', 'Laporan PDF siap disajikan.');
    } catch (err: any) {
      showToast(
        'Gagal Ekspor PDF',
        err?.message || 'Terjadi kendala saat membuat PDF.',
        'warning'
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleSaveAiInsight = () => {
    if (!aiInsight.trim()) return;
    if (savedInsights.some((item) => item.insight === aiInsight.trim())) {
      showToast('Sudah Tersimpan', 'Hasil insight ini sudah ada di riwayat tersimpan.', 'info');
      return;
    }
    const newEntry: SavedInsight = {
      id: `ins-${Date.now()}`,
      createdAt: new Date().toISOString(),
      periodLabel,
      isDummy: useDummyData,
      netRevenue: report.netRevenue,
      totalOrders: report.totalOrders,
      insight: aiInsight.trim(),
    };
    const next = [newEntry, ...savedInsights].slice(0, 20);
    setSavedInsights(next);
    try {
      localStorage.setItem(SAVED_INSIGHTS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    showToast('Insight Tersimpan 💾', 'Hasil analisis AI disimpan dan bisa dibaca ulang kapan saja.');
  };

  const handleDeleteSavedInsight = (id: string) => {
    const next = savedInsights.filter((item) => item.id !== id);
    setSavedInsights(next);
    try {
      localStorage.setItem(SAVED_INSIGHTS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    showToast('Insight Dihapus', 'Riwayat insight dihapus.', 'info');
  };

  const handleGenerateAiInsight = async () => {
    setIsGeneratingInsight(true);
    try {
      let token = '';
      try {
        token = localStorage.getItem('mayurien_token') || '';
      } catch {
        // ignore
      }

      const res = await fetch('/api/admin/ai/business-insight', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          periodLabel,
          grossRevenue: report.grossRevenue,
          netRevenue: report.netRevenue,
          totalDiscount: report.totalDiscount,
          totalOrders: report.totalOrders,
          validOrders: report.validOrders,
          cancelledOrders: report.cancelledOrders,
          averageOrderValue: report.averageOrderValue,
          totalUnitsSold: report.totalUnitsSold,
          repeatCustomerRate: report.repeatCustomerRate,
          topProducts: report.bestSellers.map((p) => ({
            name: p.name,
            units: p.units,
            revenue: p.revenue,
            stock: p.stock,
          })),
          slowProducts: report.slowMovingProducts.map((p) => ({
            name: p.name,
            units: p.units,
            stock: p.stock,
          })),
          lowStockProducts: report.lowStockProducts.map((p) => ({
            name: p.shortTitle,
            stock: p.stock,
          })),
          topCategories: report.topCategories,
          voucherStats: report.voucherStats.map((v) => ({
            code: v.code,
            uses: v.uses,
            discountTotal: v.discountTotal,
          })),
        }),
      });

      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.insight) {
        setAiInsight(data.insight);
        showToast('Analisis Bisnis AI Selesai ✨', 'Insight strategis siap dibaca.');
      } else {
        showToast(
          'Gagal Analisis AI',
          data?.message || 'Silakan coba lagi.',
          'warning'
        );
      }
    } catch {
      showToast('Koneksi Gagal', 'Tidak dapat menghubungi layanan AI.', 'warning');
    } finally {
      setIsGeneratingInsight(false);
    }
  };

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="p-8 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] neo-shadow space-y-4">
          <span className="material-symbols-outlined text-4xl text-[#674ba7] dark:text-[#d0bcff]">
            analytics
          </span>
          <h1 className="font-headline text-2xl font-bold">
            Laporan Penjualan Admin
          </h1>
          <p className="text-sm text-[#494551] dark:text-[#cbc4d1]">
            Silakan login menggunakan akun Admin untuk melihat laporan penjualan &amp; insight bisnis.
          </p>
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(true)}
            className="neo-btn px-6 py-3 rounded-xl bg-[#674ba7] text-white font-headline font-bold text-sm border-2 border-[#1c1b1b] neo-shadow-sm cursor-pointer"
          >
            Login Admin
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
            block
          </span>
          <h1 className="font-headline text-2xl font-bold">Akses Terbatas</h1>
          <p className="text-sm text-[#494551] dark:text-[#cbc4d1]">
            Halaman laporan penjualan hanya dapat diakses oleh akun Admin.
          </p>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="neo-btn px-6 py-2.5 rounded-xl bg-[#eaddff] text-[#22055d] font-headline font-bold text-xs border-2 border-[#1c1b1b] cursor-pointer"
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  const maxDailyRevenue = Math.max(
    1,
    ...report.dailyTrend.map((d) => d.revenue)
  );
  const maxCategoryRevenue = Math.max(
    1,
    ...report.topCategories.map((c) => c.revenue)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-r from-[#eaddff]/60 via-[#ffffff] to-[#ffe081]/40 dark:from-[#2c2540] dark:via-[#25242d] dark:to-[#3b3019] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#674ba7] dark:text-[#d0bcff] hover:underline print:hidden"
          >
            <span className="material-symbols-outlined text-sm">arrow_back</span>
            Kembali ke Dashboard Admin
          </Link>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-[#1c1b1b] dark:text-[#f5f3f7] flex items-center gap-2">
            <span className="material-symbols-outlined text-2xl sm:text-3xl text-[#674ba7] dark:text-[#d0bcff]">
              bar_chart
            </span>
            Laporan Penjualan &amp; Insight Bisnis
          </h1>
          <p className="text-xs sm:text-sm text-[#494551] dark:text-[#cbc4d1]">
            Periode aktif: <strong>{periodLabel}</strong> · Data transaksi, produk, stok, promo, dan pelanggan MayurienShop.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => {
              setUseDummyData((prev) => !prev);
              setAiInsight('');
            }}
            className={`neo-btn px-3.5 py-2 rounded-xl border-2 border-[#1c1b1b] neo-shadow-sm text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              useDummyData
                ? 'bg-[#fe8eb7] text-[#3e0020]'
                : 'bg-[#f6f3f2] dark:bg-[#1b1a22] text-[#1c1b1b] dark:text-[#f5f3f7]'
            }`}
          >
            <span className="material-symbols-outlined text-base">science</span>
            {useDummyData ? 'Mode Dummy: ON (3 Bulan)' : 'Lihat Data Dummy (3 Bulan)'}
          </button>
          <button
            type="button"
            onClick={fetchReportData}
            disabled={isRefreshing}
            className="neo-btn px-3.5 py-2 rounded-xl bg-white dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span className={`material-symbols-outlined text-base ${isRefreshing ? 'animate-spin' : ''}`}>
              sync
            </span>
            Refresh
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="neo-btn px-3.5 py-2 rounded-xl bg-[#eaddff] text-[#22055d] border-2 border-[#1c1b1b] neo-shadow-sm text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">download</span>
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={isExportingPdf}
            className="neo-btn px-3.5 py-2 rounded-xl bg-[#ffe081] text-[#231b00] border-2 border-[#1c1b1b] neo-shadow-sm text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-base">
              {isExportingPdf ? 'hourglass_top' : 'picture_as_pdf'}
            </span>
            {isExportingPdf ? 'Membuat PDF...' : 'Download PDF'}
          </button>
        </div>
      </div>

      {/* Main Content Layout: Left Vertical Sidebar + Right Report Content */}
      <div className="flex flex-col lg:flex-row gap-6 lg:items-stretch min-h-[calc(100vh-16rem)]">
        <AdminSidebar
          activeTab="reports"
          isSuperAdmin={isSuperAdmin}
          currentUser={currentUser}
          badges={{
            orders: orders.length,
            products: products.length,
            vouchers: vouchers.length,
            customers: customers.filter((c) => c.role !== 'admin').length,
            admins: customers.filter((c) => c.role === 'admin').length,
          }}
          onLogout={logout}
        />

        <div className="flex-1 min-w-0 w-full space-y-6">
          {/* Dummy Data Notice Banner */}
      {useDummyData && (
        <div className="p-3.5 rounded-2xl bg-[#ffe081] text-[#231b00] border-2 border-[#1c1b1b] neo-shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs print:hidden">
          <div className="flex items-center gap-2 font-bold">
            <span className="material-symbols-outlined text-base">science</span>
            <span>
              Sedang menampilkan <strong>Data Dummy Simulasi ({dummyOrders.length} pesanan dalam 3 bulan terakhir)</strong> sebagai contoh tampilan laporan.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setUseDummyData(false);
              setAiInsight('');
            }}
            className="px-3 py-1.5 rounded-xl bg-white text-[#1c1b1b] border border-[#1c1b1b] font-bold text-[11px] cursor-pointer shrink-0 self-start sm:self-auto"
          >
            Tampilkan Data Asli ({orders.length})
          </button>
        </div>
      )}

      {/* 1. Filter Periode */}
      <section className="p-4 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'today', label: 'Hari Ini' },
              { id: '7d', label: '7 Hari' },
              { id: '30d', label: '30 Hari' },
              { id: 'month', label: 'Bulan Ini' },
              { id: 'all', label: 'Semua Waktu' },
              { id: 'custom', label: 'Pilih Tanggal' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriodPreset(p.id)}
              className={`px-3 py-1.5 rounded-xl border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-bold cursor-pointer transition-colors ${
                periodPreset === p.id
                  ? 'bg-[#674ba7] dark:bg-[#d0bcff] text-white dark:text-[#22055d]'
                  : 'bg-[#f6f3f2] dark:bg-[#1b1a22] text-[#1c1b1b] dark:text-[#f5f3f7] hover:bg-[#eaddff] dark:hover:bg-[#32303d]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {periodPreset === 'custom' && (
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] font-semibold"
            />
            <span className="font-bold">s/d</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] font-semibold"
            />
          </div>
        )}
      </section>

      {/* 2. Ringkasan Kinerja Bisnis (KPI Cards) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#494551] dark:text-[#cbc4d1]">
              Omzet Bersih
            </span>
            <span className="w-8 h-8 rounded-xl bg-[#eaddff] text-[#22055d] border border-[#1c1b1b] flex items-center justify-center">
              <span className="material-symbols-outlined text-base">payments</span>
            </span>
          </div>
          <p className="font-headline text-2xl font-extrabold text-[#674ba7] dark:text-[#d0bcff] tabular-nums">
            {formatIDR(report.netRevenue)}
          </p>
          <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1]">
            Kotor: {formatIDR(report.grossRevenue)} · Diskon: {formatIDR(report.totalDiscount)}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#494551] dark:text-[#cbc4d1]">
              Total Pesanan
            </span>
            <span className="w-8 h-8 rounded-xl bg-[#ffd9e3] text-[#3e0020] border border-[#1c1b1b] flex items-center justify-center">
              <span className="material-symbols-outlined text-base">shopping_bag</span>
            </span>
          </div>
          <p className="font-headline text-2xl font-extrabold tabular-nums">
            {report.totalOrders}
          </p>
          <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1]">
            {report.validOrders} valid ({report.successRate.toFixed(0)}%) · {report.cancelledOrders} batal
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#494551] dark:text-[#cbc4d1]">
              Rata-rata Nilai Order (AOV)
            </span>
            <span className="w-8 h-8 rounded-xl bg-[#ffe081] text-[#231b00] border border-[#1c1b1b] flex items-center justify-center">
              <span className="material-symbols-outlined text-base">receipt_long</span>
            </span>
          </div>
          <p className="font-headline text-2xl font-extrabold tabular-nums">
            {formatIDR(Math.round(report.averageOrderValue))}
          </p>
          <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1]">
            Rata-rata {report.avgItemsPerOrder.toFixed(1)} item per transaksi
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#494551] dark:text-[#cbc4d1]">
              Unit Terjual &amp; Repeat Order
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-200 text-emerald-950 border border-[#1c1b1b] flex items-center justify-center">
              <span className="material-symbols-outlined text-base">inventory_2</span>
            </span>
          </div>
          <p className="font-headline text-2xl font-extrabold tabular-nums">
            {report.totalUnitsSold} pcs
          </p>
          <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1]">
            Repeat customer: <strong>{report.repeatCustomerRate.toFixed(1)}%</strong>
          </p>
        </div>
      </section>

      {/* 6. Insight & Rekomendasi Aksi Otomatis */}
      <section className="p-5 rounded-3xl bg-gradient-to-br from-[#eaddff]/45 via-white to-[#ffd9e3]/35 dark:from-[#2c2540] dark:via-[#25242d] dark:to-[#3b2032] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-headline font-bold text-lg flex items-center gap-2">
              <span className="material-symbols-outlined text-[#674ba7] dark:text-[#d0bcff]">
                auto_awesome
              </span>
              Insight Keadaan Toko &amp; Rekomendasi Aksi
            </h2>
            <p className="text-xs text-[#494551] dark:text-[#cbc4d1]">
              Ringkasan otomatis kondisi bisnis saat ini ditambah analisis mendalam berbasis AI.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerateAiInsight}
            disabled={isGeneratingInsight}
            className="neo-btn px-4 py-2.5 rounded-xl bg-[#674ba7] dark:bg-[#d0bcff] text-white dark:text-[#22055d] border-2 border-[#1c1b1b] neo-shadow-sm text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 print:hidden shrink-0"
          >
            <span className="material-symbols-outlined text-base">
              {isGeneratingInsight ? 'hourglass_top' : 'psychology'}
            </span>
            {isGeneratingInsight ? 'Menganalisis...' : 'Analisis Bisnis AI'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-white/90 dark:bg-[#1b1a22] border border-[#1c1b1b]/20 dark:border-[#484554] space-y-1">
            <p className="font-bold text-[#674ba7] dark:text-[#d0bcff]">Produk Unggulan</p>
            <p className="font-semibold">
              {report.bestSellers[0]
                ? `${report.bestSellers[0].name} (${report.bestSellers[0].units} pcs terjual)`
                : 'Belum ada penjualan pada periode ini.'}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white/90 dark:bg-[#1b1a22] border border-[#1c1b1b]/20 dark:border-[#484554] space-y-1">
            <p className="font-bold text-[#9b3e64] dark:text-[#fe8eb7]">Prioritas Restock</p>
            <p className="font-semibold">
              {report.lowStockProducts.length > 0
                ? `${report.lowStockProducts.length} produk stok menipis (<5 pcs), perlu segera di-restock.`
                : 'Semua produk aktif memiliki stok aman (>= 5 pcs).'}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white/90 dark:bg-[#1b1a22] border border-[#1c1b1b]/20 dark:border-[#484554] space-y-1">
            <p className="font-bold text-emerald-700 dark:text-emerald-300">Kinerja Promo</p>
            <p className="font-semibold">
              {report.voucherStats[0]
                ? `Kode ${report.voucherStats[0].code} paling efektif (${report.voucherStats[0].uses}x dipakai).`
                : `${vouchers.filter((v) => v.is_active).length} voucher aktif siap dipromosikan.`}
            </p>
          </div>
        </div>

        {aiInsight && (
          <div className="p-4 rounded-2xl bg-white dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap border-b border-[#1c1b1b]/15 dark:border-[#484554] pb-2.5">
              <span className="text-xs font-bold text-[#674ba7] dark:text-[#d0bcff] flex items-center gap-1">
                <span className="material-symbols-outlined text-sm">insights</span>
                Hasil Analisis &amp; Strategi Penjualan AI
              </span>
              <button
                type="button"
                onClick={handleSaveAiInsight}
                className="px-3 py-1 rounded-xl bg-emerald-200 hover:bg-emerald-300 text-emerald-950 border border-[#1c1b1b] text-[11px] font-bold flex items-center gap-1 cursor-pointer print:hidden"
              >
                <span className="material-symbols-outlined text-sm">bookmark_add</span>
                Simpan Insight
              </button>
            </div>
            <div className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-line">
              {aiInsight}
            </div>
          </div>
        )}

        {savedInsights.length > 0 && (
          <div className="pt-2 space-y-2 print:hidden">
            <p className="text-xs font-bold text-[#494551] dark:text-[#cbc4d1] flex items-center gap-1.5">
              <span className="material-symbols-outlined text-sm">history</span>
              Riwayat Insight Tersimpan ({savedInsights.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {savedInsights.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-2xl bg-white/90 dark:bg-[#1b1a22] border border-[#1c1b1b]/25 dark:border-[#484554] flex items-start justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <strong className="text-[11px]">{item.periodLabel}</strong>
                      <span className="px-1.5 py-0.5 rounded-full bg-[#eaddff] text-[#22055d] border border-[#1c1b1b] text-[9px] font-bold">
                        {item.isDummy ? 'Dummy' : 'Data Asli'}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#494551] dark:text-[#cbc4d1]">
                      {new Date(item.createdAt).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · {formatIDR(item.netRevenue)} ({item.totalOrders} order)
                    </p>
                    <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1] line-clamp-2">
                      {item.insight}
                    </p>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setAiInsight(item.insight)}
                      className="px-2 py-1 rounded-lg bg-[#eaddff] text-[#22055d] border border-[#1c1b1b] text-[10px] font-bold cursor-pointer"
                    >
                      Baca
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSavedInsight(item.id)}
                      className="px-2 py-1 rounded-lg bg-rose-100 text-rose-900 border border-[#1c1b1b] text-[10px] font-bold cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 3. Grafik Tren & Komposisi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 p-5 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-4">
          <h2 className="font-headline font-bold text-base flex items-center gap-2">
            <span className="material-symbols-outlined text-[#674ba7] dark:text-[#d0bcff]">
              trending_up
            </span>
            Tren Omzet Harian (14 Hari Aktif Terakhir)
          </h2>

          {report.dailyTrend.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#494551] dark:text-[#cbc4d1]">
              Belum ada transaksi pada periode ini untuk ditampilkan di grafik.
            </div>
          ) : (
            <div className="h-52 flex items-end gap-2 pt-4 pb-1 overflow-x-auto">
              {report.dailyTrend.map((day) => {
                const heightPct = Math.max(
                  10,
                  Math.round((day.revenue / maxDailyRevenue) * 100)
                );
                return (
                  <div
                    key={day.dateKey}
                    className="flex-1 min-w-[36px] flex flex-col items-center gap-1.5 h-full justify-end group"
                    title={`${day.label}: ${formatIDR(day.revenue)} (${day.orders} order)`}
                  >
                    <span className="text-[10px] font-extrabold text-[#674ba7] dark:text-[#d0bcff] opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                      {day.orders}x
                    </span>
                    <div className="w-full flex-1 flex items-end">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className="w-full rounded-t-xl bg-[#674ba7] dark:bg-[#d0bcff] border-2 border-[#1c1b1b] transition-all group-hover:bg-[#fe8eb7]"
                      />
                    </div>
                    <span className="text-[10px] font-bold text-[#494551] dark:text-[#cbc4d1] whitespace-nowrap">
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 p-5 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-4">
          <h2 className="font-headline font-bold text-base flex items-center gap-2">
            <span className="material-symbols-outlined text-[#9b3e64] dark:text-[#fe8eb7]">
              donut_small
            </span>
            Performa per Kategori
          </h2>

          {report.topCategories.length === 0 ? (
            <p className="text-xs text-[#494551] dark:text-[#cbc4d1] py-6 text-center">
              Belum ada data penjualan kategori pada periode ini.
            </p>
          ) : (
            <div className="space-y-3">
              {report.topCategories.map((cat) => {
                const pct = Math.max(
                  6,
                  Math.round((cat.revenue / maxCategoryRevenue) * 100)
                );
                return (
                  <div key={cat.category} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between font-bold">
                      <span className="truncate">{cat.category}</span>
                      <span className="tabular-nums">
                        {formatIDR(cat.revenue)} ({cat.units} pcs)
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b] overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full bg-[#674ba7] dark:bg-[#d0bcff]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-[#1c1b1b]/15 dark:border-[#484554] grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="font-bold text-[#494551] dark:text-[#cbc4d1] mb-1">
                Metode Bayar Favorit
              </p>
              {report.paymentStats.length === 0 ? (
                <p className="text-[11px] text-[#494551]">-</p>
              ) : (
                report.paymentStats.slice(0, 3).map((p) => (
                  <p key={p.id} className="text-[11px] font-semibold truncate">
                    {p.name}: <strong>{p.count}x</strong>
                  </p>
                ))
              )}
            </div>
            <div>
              <p className="font-bold text-[#494551] dark:text-[#cbc4d1] mb-1">
                Pengiriman Favorit
              </p>
              {report.shippingStats.length === 0 ? (
                <p className="text-[11px] text-[#494551]">-</p>
              ) : (
                report.shippingStats.slice(0, 3).map((s) => (
                  <p key={s.id} className="text-[11px] font-semibold truncate">
                    {s.name}: <strong>{s.count}x</strong>
                  </p>
                ))
              )}
            </div>
          </div>
        </section>
      </div>

      {/* 4. Analisis Performa Produk & Stok */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="p-5 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-3">
          <h2 className="font-headline font-bold text-base flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-600">
              workspace_premium
            </span>
            Produk Terlaris
          </h2>
          {report.bestSellers.length === 0 ? (
            <p className="text-xs text-[#494551] dark:text-[#cbc4d1]">
              Belum ada produk terjual pada periode ini.
            </p>
          ) : (
            <div className="space-y-2">
              {report.bestSellers.map((p, idx) => (
                <div
                  key={`${p.id}-${idx}`}
                  className="p-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b]/15 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold truncate">
                      {idx + 1}. {p.name}
                    </p>
                    <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1]">
                      {p.units} terjual · Sisa {p.stock} pcs
                    </p>
                  </div>
                  <strong className="tabular-nums shrink-0">
                    {formatIDR(p.revenue)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="p-5 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-3">
          <h2 className="font-headline font-bold text-base flex items-center gap-2">
            <span className="material-symbols-outlined text-amber-600">
              hourglass_empty
            </span>
            Produk Slow-Moving
          </h2>
          <div className="space-y-2">
            {report.slowMovingProducts.map((p) => (
              <div
                key={p.id}
                className="p-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b]/15 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold truncate">{p.name}</p>
                  <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1]">
                    Terjual {p.units} pcs · Stok {p.stock} pcs
                  </p>
                </div>
                <Link
                  href={`/admin/products/${p.id}/edit`}
                  className="px-2 py-1 rounded-lg bg-[#ffe081] text-[#231b00] border border-[#1c1b1b] text-[10px] font-bold shrink-0"
                >
                  Edit
                </Link>
              </div>
            ))}
          </div>
        </section>

        <section className="p-5 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-3">
          <h2 className="font-headline font-bold text-base flex items-center gap-2">
            <span className="material-symbols-outlined text-rose-600">warning</span>
            Stok Kritis (&lt;5 pcs) ({report.lowStockProducts.length})
          </h2>
          {report.lowStockProducts.length === 0 ? (
            <p className="text-xs text-[#494551] dark:text-[#cbc4d1]">
              Semua produk aktif stoknya aman (&ge; 5 pcs).
            </p>
          ) : (
            <div className="space-y-2">
              {report.lowStockProducts.map((p) => (
                <div
                  key={p.id}
                  className="p-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b]/15 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold truncate">{p.shortTitle}</p>
                    <p className="text-[11px] font-extrabold text-[#9b3e64] dark:text-[#fe8eb7]">
                      {p.stock === 0 ? 'Stok Habis (0)' : `Sisa ${p.stock} pcs`}
                    </p>
                  </div>
                  <Link
                    href={`/admin/products/${p.id}/edit`}
                    className="px-2 py-1 rounded-lg bg-[#eaddff] text-[#22055d] border border-[#1c1b1b] text-[10px] font-bold shrink-0"
                  >
                    Restock
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 5. Efektivitas Voucher & Top Pelanggan */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="p-5 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-3">
          <h2 className="font-headline font-bold text-base flex items-center gap-2">
            <span className="material-symbols-outlined text-[#674ba7] dark:text-[#d0bcff]">
              confirmation_number
            </span>
            Efektivitas Voucher Promo
          </h2>
          {report.voucherStats.length === 0 ? (
            <p className="text-xs text-[#494551] dark:text-[#cbc4d1]">
              Belum ada voucher yang digunakan pada periode ini.
            </p>
          ) : (
            <div className="space-y-2">
              {report.voucherStats.map((v) => (
                <div
                  key={v.code}
                  className="p-3 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b]/15 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <span className="px-2 py-0.5 rounded-md bg-[#ffe081] text-[#231b00] border border-[#1c1b1b] font-bold">
                      {v.code}
                    </span>
                    <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1] mt-1">
                      Dipakai {v.uses}x · Subsidi {formatIDR(v.discountTotal)}
                    </p>
                  </div>
                  <strong className="tabular-nums">
                    Omzet {formatIDR(v.revenue)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="p-5 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow space-y-3">
          <h2 className="font-headline font-bold text-base flex items-center gap-2">
            <span className="material-symbols-outlined text-[#9b3e64] dark:text-[#fe8eb7]">
              group
            </span>
            Top Pelanggan (VIP Spenders)
          </h2>
          {report.topCustomers.length === 0 ? (
            <p className="text-xs text-[#494551] dark:text-[#cbc4d1]">
              Belum ada data transaksi pelanggan pada periode ini.
            </p>
          ) : (
            <div className="space-y-2">
              {report.topCustomers.map((c, idx) => (
                <div
                  key={c.email}
                  className="p-3 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b]/15 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="font-bold truncate">
                        {idx + 1}. {c.name}
                      </p>
                      <span className="px-1.5 py-0.5 rounded-full bg-[#eaddff] text-[#22055d] border border-[#1c1b1b] text-[10px] font-bold shrink-0">
                        {c.tier}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1] truncate">
                      {c.email} · {c.orders} pesanan
                    </p>
                  </div>
                  <strong className="tabular-nums shrink-0">
                    {formatIDR(c.spent)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
        </div>
      </div>
    </div>
  );
}
