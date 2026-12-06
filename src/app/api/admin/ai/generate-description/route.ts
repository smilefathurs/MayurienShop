import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedProfile } from '@/lib/supabase/server';
import { formatIDR } from '@/data/products';

const generateDescSchema = z.object({
  title: z.string().trim().optional(),
  shortTitle: z.string().trim().optional(),
  categoryTitle: z.string().trim().optional(),
  shortSubtitle: z.string().trim().optional(),
  price: z.number().nonnegative().optional(),
  compareAtPrice: z.number().nonnegative().optional(),
  stock: z.number().int().nonnegative().optional(),
  stockNote: z.string().trim().optional(),
  badgeText: z.string().trim().optional(),
  colorVariants: z.array(z.string()).optional(),
  layoutVariants: z.array(z.string()).optional(),
  highlights: z.array(z.string()).optional(),
  isTrending: z.boolean().optional(),
  isNewArrival: z.boolean().optional(),
  isPreOrder: z.boolean().optional(),
});

function sanitizeDescription(text: string): string {
  const cleaned = text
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

  // Ensure maximum 3 paragraphs
  const paragraphs = cleaned
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 3);

  return paragraphs.join('\n\n');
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
          message:
            'ADMIN_GEMINI_API_KEY belum dikonfigurasi di server (.env).',
        },
        { status: 500 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = generateDescSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: 'Data produk tidak valid.' },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const productName = d.title || d.shortTitle || '';
    if (productName.length < 2) {
      return NextResponse.json(
        {
          success: false,
          message: 'Isi Judul atau Nama Singkat produk terlebih dahulu.',
        },
        { status: 400 }
      );
    }

    const detailLines: string[] = [
      `Judul Lengkap: ${d.title || productName}`,
      `Nama Singkat: ${d.shortTitle || productName}`,
    ];
    if (d.categoryTitle) detailLines.push(`Kategori: ${d.categoryTitle}`);
    if (d.shortSubtitle) detailLines.push(`Subjudul / Highlight: ${d.shortSubtitle}`);
    if (d.price !== undefined && d.price > 0) {
      detailLines.push(`Harga Jual: ${formatIDR(d.price)}`);
    }
    if (d.compareAtPrice && d.compareAtPrice > (d.price || 0)) {
      detailLines.push(`Harga Coret: ${formatIDR(d.compareAtPrice)}`);
    }
    if (d.stock !== undefined) detailLines.push(`Stok Tersedia: ${d.stock} pcs`);
    if (d.stockNote) detailLines.push(`Catatan Stok: ${d.stockNote}`);
    if (d.badgeText) detailLines.push(`Badge Promo: ${d.badgeText}`);
    if (d.colorVariants && d.colorVariants.length > 0) {
      detailLines.push(`Varian Warna/Style: ${d.colorVariants.join(', ')}`);
    }
    if (d.layoutVariants && d.layoutVariants.length > 0) {
      detailLines.push(`Varian Tipe/Ukuran: ${d.layoutVariants.join(', ')}`);
    }
    if (d.highlights && d.highlights.length > 0) {
      detailLines.push(`Poin Keunggulan:\n- ${d.highlights.join('\n- ')}`);
    }
    const flags: string[] = [];
    if (d.isTrending) flags.push('Trending');
    if (d.isNewArrival) flags.push('Produk Terbaru');
    if (d.isPreOrder) flags.push('Pre-Order (PO)');
    if (flags.length > 0) detailLines.push(`Status Etalase: ${flags.join(', ')}`);

    const systemPrompt = [
      'Kamu adalah copywriter profesional untuk toko stationery & aksesori meja MayurienShop.',
      'Buatkan deskripsi produk yang menarik, hangat, persuasif, dan jelas agar calon pembeli tertarik membeli.',
      '',
      'ATURAN KETAT (WAJIB DIPATUHI):',
      '- HANYA gunakan fakta, spesifikasi, varian, harga, dan keunggulan yang tertulis pada DATA INPUT ADMIN di bawah.',
      '- DILARANG mengarang spesifikasi tambahan (seperti ketebalan kertas GSM, bahan kulit/plastik, dimensi cm, jumlah halaman, atau bonus stiker/gratis ongkir) jika tidak disebutkan di data input admin.',
      '- Maksimal 3 paragraf singkat dan padat (jangan terlalu panjang).',
      '- Gunakan bahasa Indonesia yang natural dan profesional.',
      '- Gunakan teks polos yang rapi. DILARANG memakai tanda bintang (* atau **), pagar (#), backtick (`), atau karakter markdown aneh.',
    ].join('\n');

    const userPrompt = `DATA INPUT ADMIN:\n${detailLines.join('\n')}\n\nTuliskan deskripsi produknya (maksimal 3 paragraf):`;

    const models = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];
    let lastError = 'Gagal menghubungi layanan AI.';
    let generated = '';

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
            temperature: 0.45,
            maxOutputTokens: 450,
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
        generated = sanitizeDescription(candidateText);
        break;
      }
    }

    if (!generated) {
      return NextResponse.json(
        { success: false, message: lastError },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      description: generated,
    });
  } catch (error: any) {
    console.error('Admin generate description error:', error);
    return NextResponse.json(
      {
        success: false,
        message: error?.message || 'Gagal membuat deskripsi dengan AI.',
      },
      { status: 500 }
    );
  }
}
