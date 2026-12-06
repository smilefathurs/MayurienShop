import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedProfile } from '@/lib/supabase/server';

const insightRequestSchema = z.object({
  periodLabel: z.string().trim().min(1),
  grossRevenue: z.number(),
  netRevenue: z.number(),
  totalDiscount: z.number(),
  totalOrders: z.number(),
  validOrders: z.number(),
  cancelledOrders: z.number(),
  averageOrderValue: z.number(),
  totalUnitsSold: z.number(),
  repeatCustomerRate: z.number(),
  topProducts: z
    .array(z.object({ name: z.string(), units: z.number(), revenue: z.number(), stock: z.number() }))
    .max(10),
  slowProducts: z
    .array(z.object({ name: z.string(), units: z.number(), stock: z.number() }))
    .max(10),
  lowStockProducts: z
    .array(z.object({ name: z.string(), stock: z.number() }))
    .max(15),
  topCategories: z
    .array(z.object({ category: z.string(), units: z.number(), revenue: z.number() }))
    .max(10),
  voucherStats: z
    .array(z.object({ code: z.string(), uses: z.number(), discountTotal: z.number() }))
    .max(10),
});

function sanitizeInsightText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/^[ \t]*\*+[ \t]+/gm, '- ')
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
    .replace(/```[\s\S]*?```/g, (block) =>
      block.replace(/```[a-zA-Z]*\n?/g, '').replace(/```/g, '')
    )
    .replace(/`/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function POST(req: NextRequest) {
  try {
    const { user, profile } = await getAuthenticatedProfile(req);
    if (!user || (profile?.role !== 'admin' && profile?.role !== 'super_admin')) {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Memerlukan hak Admin.' },
        { status: 403 }
      );
    }

    const apiKey = (
      process.env.ADMIN_GEMINI_API_KEY ||
      process.env.GEMINI_API_KEY ||
      ''
    ).trim();

    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          message: 'ADMIN_GEMINI_API_KEY belum dikonfigurasi di server (.env).',
        },
        { status: 500 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = insightRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: 'Data ringkasan laporan tidak valid.' },
        { status: 400 }
      );
    }

    const d = parsed.data;

    const systemPrompt = [
      'Kamu adalah konsultan analis bisnis e-commerce untuk MayurienShop (toko stationery & aksesori meja).',
      'Tugasmu menganalisis DATA LAPORAN AKTUAL dan menyusun jawaban terstruktur menjadi 3 bagian jelas:',
      '1. Ringkasan Kondisi Bisnis Saat Ini: evaluasi singkat omzet, pesanan, AOV, produk terlaris, dan kesehatan stok.',
      '2. Hal yang Harus Ditingkatkan: poin spesifik tentang kelemahan atau peluang yang belum maksimal (misalnya produk slow-moving, stok kritis, pembatalan pesanan, repeat order, atau penggunaan voucher).',
      '3. Rekomendasi Strategi Penjualan Kedepannya: 3-4 langkah strategi konkret untuk meningkatkan penjualan (misalnya bundling produk best seller dengan slow-moving, penyesuaian promo voucher, prioritas restock, dan program retensi pelanggan).',
      '',
      'ATURAN KETAT:',
      '- HANYA mengacu pada angka, produk, kategori, dan voucher yang ada di DATA LAPORAN AKTUAL.',
      '- Jika transaksi masih 0 atau sedikit, berikan insight realistis tentang langkah aktivasi penjualan awal, promosi voucher, atau pengelolaan stok.',
      '- Format tulisan polos yang rapi: gunakan subjudul jelas + poin bernomor (1., 2., 3.) atau strip (- ).',
      '- DILARANG menggunakan tanda bintang (* atau **), pagar (#), atau backtick (`).',
    ].join('\n');

    const userPrompt = [
      `DATA LAPORAN AKTUAL (${d.periodLabel}):`,
      `- Omzet Kotor: Rp ${d.grossRevenue.toLocaleString('id-ID')}`,
      `- Omzet Bersih: Rp ${d.netRevenue.toLocaleString('id-ID')}`,
      `- Total Subsidi Voucher: Rp ${d.totalDiscount.toLocaleString('id-ID')}`,
      `- Total Pesanan: ${d.totalOrders} (Valid: ${d.validOrders}, Dibatalkan: ${d.cancelledOrders})`,
      `- Rata-rata Nilai Order (AOV): Rp ${Math.round(d.averageOrderValue).toLocaleString('id-ID')}`,
      `- Total Unit Terjual: ${d.totalUnitsSold} pcs`,
      `- Repeat Customer Rate: ${d.repeatCustomerRate.toFixed(1)}%`,
      `- Top Produk: ${
        d.topProducts.length > 0
          ? d.topProducts.map((p) => `${p.name} (${p.units} terjual, sisa ${p.stock})`).join('; ')
          : 'Belum ada penjualan'
      }`,
      `- Produk Slow-Moving: ${
        d.slowProducts.length > 0
          ? d.slowProducts.map((p) => `${p.name} (terjual ${p.units}, stok ${p.stock})`).join('; ')
          : 'Tidak ada'
      }`,
      `- Stok Kritis (<5 pcs): ${
        d.lowStockProducts.length > 0
          ? d.lowStockProducts.map((p) => `${p.name} (${p.stock} pcs)`).join('; ')
          : 'Semua stok aman'
      }`,
      `- Performa Kategori: ${
        d.topCategories.length > 0
          ? d.topCategories.map((c) => `${c.category} (${c.units} unit, Rp ${c.revenue.toLocaleString('id-ID')})`).join('; ')
          : 'Belum ada data'
      }`,
      `- Penggunaan Voucher: ${
        d.voucherStats.length > 0
          ? d.voucherStats.map((v) => `${v.code} (${v.uses}x dipakai)`).join('; ')
          : 'Belum ada voucher terpakai'
      }`,
      '',
      'Buat analisis lengkap (Ringkasan Kondisi Bisnis, Hal yang Harus Ditingkatkan, dan Rekomendasi Strategi Penjualan Kedepannya):',
    ].join('\n');

    const models = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];
    let lastError = 'Gagal menghubungi layanan AI.';
    let insight = '';

    for (const model of models) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 1000,
          },
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        lastError =
          data?.error?.message || `Gemini API error (${response.status})`;
        if (response.status === 404 || response.status === 503) continue;
        return NextResponse.json(
          { success: false, message: lastError },
          { status: 500 }
        );
      }

      const candidateText =
        data?.candidates?.[0]?.content?.parts
          ?.map((part: any) => part?.text || '')
          .join('') || '';

      if (candidateText.trim()) {
        insight = sanitizeInsightText(candidateText);
        break;
      }
    }

    if (!insight) {
      return NextResponse.json(
        { success: false, message: lastError },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, insight });
  } catch (error: any) {
    console.error('Admin business insight error:', error);
    return NextResponse.json(
      {
        success: false,
        message: error?.message || 'Gagal menganalisis laporan dengan AI.',
      },
      { status: 500 }
    );
  }
}
