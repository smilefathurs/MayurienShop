import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient, getAuthenticatedProfile } from '@/lib/supabase/server';
import { PRODUCTS, formatIDR } from '@/data/products';

const CHAT_LIMIT = 5;
const WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
const QUOTA_COOKIE_NAME = 'mayurien_ai_quota';
const GUEST_ID_COOKIE_NAME = 'mayurien_guest_id';

interface QuotaRecord {
  key: string;
  count: number;
  firstChatAt: number;
}

const globalForQuota = globalThis as unknown as {
  __mayurienAiQuotaMap?: Map<string, QuotaRecord>;
};

const quotaMap =
  globalForQuota.__mayurienAiQuotaMap ??
  (globalForQuota.__mayurienAiQuotaMap = new Map<string, QuotaRecord>());

const chatRequestSchema = z.object({
  message: z.string().trim().min(1, 'Pesan tidak boleh kosong.').max(600, 'Pesan maksimal 600 karakter.'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(1200),
      })
    )
    .max(10)
    .optional(),
});

function getSigningSecret(): string {
  return (
    process.env.CS_GEMINI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_ ||
    'mayurien-cs-ai-fallback-secret'
  );
}

function signPayload(data: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(data)
    .digest('base64url');
}

function encodeQuotaCookie(record: QuotaRecord): string {
  const json = Buffer.from(JSON.stringify(record), 'utf8').toString('base64url');
  const sig = signPayload(json);
  return `${json}.${sig}`;
}

function decodeQuotaCookie(raw?: string): QuotaRecord | null {
  if (!raw || !raw.includes('.')) return null;
  const [json, sig] = raw.split('.');
  if (!json || !sig) return null;
  const expected = signPayload(json);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(json, 'base64url').toString('utf8'));
    if (
      typeof parsed?.key === 'string' &&
      typeof parsed?.count === 'number' &&
      typeof parsed?.firstChatAt === 'number'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function normalizeWindow(record: QuotaRecord | null, key: string, now: number): QuotaRecord {
  if (!record || record.firstChatAt <= 0 || now - record.firstChatAt >= WINDOW_MS) {
    return { key, count: 0, firstChatAt: 0 };
  }
  return {
    key,
    count: Math.max(0, record.count),
    firstChatAt: record.firstChatAt,
  };
}

function formatRemainingDuration(ms: number): string {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) return `${hours} jam ${minutes} menit`;
  if (hours > 0) return `${hours} jam`;
  return `${minutes} menit`;
}

/**
 * Strips any markdown asterisks, hashtags, backticks, or awkward formatting
 * so the customer always receives clean, professional plain text.
 */
function sanitizeAiResponse(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    // Convert markdown links [Label](/product/slug) into "Label /product/slug"
    .replace(/\[([^\]]+)\]\((\/product\/[a-zA-Z0-9_-]+)\)/g, '$1 ($2)')
    // Convert markdown bullet "* " at start of line into "- "
    .replace(/^[ \t]*\*+[ \t]+/gm, '- ')
    // Remove bold/italic asterisks & underscores
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    // Remove markdown headings (#, ##, ###)
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
    // Remove inline code backticks & code fences
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```[a-zA-Z]*\n?/g, '').replace(/```/g, ''))
    .replace(/`/g, '')
    // Collapse 3+ consecutive newlines into 2
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function resolveQuotaIdentity(req: NextRequest): Promise<{
  key: string;
  guestIdToSet?: string;
  record: QuotaRecord;
  isSuperAdmin: boolean;
}> {
  const now = Date.now();
  const { user, profile } = await getAuthenticatedProfile(req).catch(() => ({
    user: null,
    profile: null,
  }));

  const isSuperAdmin = Boolean(
    user &&
      (profile?.role === 'super_admin' ||
        (profile?.role === 'admin' &&
          (profile?.tier || '').toLowerCase() === 'super admin'))
  );

  let key: string;
  let guestIdToSet: string | undefined;

  if (user?.id) {
    key = `user:${user.id}`;
  } else {
    const existingGuestId = req.cookies.get(GUEST_ID_COOKIE_NAME)?.value;
    if (existingGuestId) {
      key = `guest:${existingGuestId}`;
    } else {
      const generatedId = crypto.randomUUID();
      guestIdToSet = generatedId;
      key = `guest:${generatedId}`;
    }
  }

  const cookieRec = decodeQuotaCookie(req.cookies.get(QUOTA_COOKIE_NAME)?.value);
  const mapRec = quotaMap.get(key) ?? null;

  const normCookie =
    cookieRec && cookieRec.key === key ? normalizeWindow(cookieRec, key, now) : { key, count: 0, firstChatAt: 0 };
  const normMap = normalizeWindow(mapRec, key, now);

  // Pick the active record with the higher count to prevent bypass
  let merged: QuotaRecord;
  if (normMap.count >= normCookie.count) {
    merged = normMap;
  } else {
    merged = normCookie;
  }

  if (merged.count > 0) {
    quotaMap.set(key, merged);
  } else {
    quotaMap.delete(key);
  }

  return { key, guestIdToSet, record: merged, isSuperAdmin };
}

function buildQuotaResponse(record: QuotaRecord, isSuperAdmin = false) {
  if (isSuperAdmin) {
    return {
      limit: CHAT_LIMIT,
      used: 0,
      remaining: 9999,
      resetAt: null,
      unlimited: true,
    };
  }
  const resetAt = record.firstChatAt > 0 ? record.firstChatAt + WINDOW_MS : null;
  const remaining = Math.max(0, CHAT_LIMIT - record.count);
  return {
    limit: CHAT_LIMIT,
    used: record.count,
    remaining,
    resetAt,
    unlimited: false,
  };
}

function applyQuotaCookies(
  res: NextResponse,
  record: QuotaRecord,
  guestIdToSet?: string
) {
  const maxAgeSeconds = Math.ceil(WINDOW_MS / 1000);
  res.cookies.set(QUOTA_COOKIE_NAME, encodeQuotaCookie(record), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  });

  if (guestIdToSet) {
    res.cookies.set(GUEST_ID_COOKIE_NAME, guestIdToSet, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
    });
  }
}

async function buildCatalogContext(): Promise<string> {
  try {
    const supabase = await createServerSupabaseClient();
    const [{ data: dbProducts }, { data: dbVouchers }] = await Promise.all([
      supabase
        .from('products')
        .select(
          'slug, title, short_title, category_label, short_subtitle, price, compare_at_price, stock, stock_note, color_variants, layout_variants, is_trending, is_new_arrival, is_pre_order, status'
        )
        .eq('status', 'published')
        .order('created_at', { ascending: false }),
      supabase
        .from('vouchers')
        .select('code, discount, min_spend, is_active')
        .eq('is_active', true),
    ]);

    const productRows =
      dbProducts && dbProducts.length > 0
        ? dbProducts.map((p: any) => ({
            title: p.title,
            shortTitle: p.short_title,
            category: p.category_label,
            subtitle: p.short_subtitle,
            price: p.price,
            compareAtPrice: p.compare_at_price,
            stock: p.stock,
            stockNote: p.stock_note,
            variants: Array.isArray(p.color_variants)
              ? p.color_variants.map((v: any) => v.label).filter(Boolean).join(', ')
              : '',
            layouts: Array.isArray(p.layout_variants)
              ? p.layout_variants.filter(Boolean).join(', ')
              : '',
            slug: p.slug,
            isPreOrder: Boolean(p.is_pre_order),
          }))
        : PRODUCTS.filter((p) => (p.status || 'published') === 'published').map((p) => ({
            title: p.title,
            shortTitle: p.shortTitle,
            category: p.categoryLabel,
            subtitle: p.shortSubtitle,
            price: p.price,
            compareAtPrice: p.compareAtPrice,
            stock: p.stock,
            stockNote: p.stockNote,
            variants: (p.colorVariants || []).map((v) => v.label).join(', '),
            layouts: (p.layoutVariants || []).join(', '),
            slug: p.slug,
            isPreOrder: Boolean(p.isPreOrder),
          }));

    const catalogLines = productRows.map((p, idx) => {
      const parts = [
        `${idx + 1}. ${p.shortTitle} (${p.title})`,
        `Kategori: ${p.category}`,
        `Harga: ${formatIDR(p.price)}`,
        `Stok: ${p.stock} pcs${p.stock <= 0 ? ' (HABIS)' : ''}`,
      ];
      if (p.subtitle) parts.push(`Info: ${p.subtitle}`);
      if (p.variants) parts.push(`Varian: ${p.variants}`);
      if (p.layouts) parts.push(`Ukuran/Tipe: ${p.layouts}`);
      if (p.isPreOrder) parts.push('Status: Pre-Order');
      parts.push(`Halaman: /product/${p.slug}`);
      return parts.join(' | ');
    });

    const voucherLines =
      dbVouchers && dbVouchers.length > 0
        ? dbVouchers.map(
            (v: any) =>
              `- Kode ${v.code}: potongan ${formatIDR(v.discount)} (min. belanja ${formatIDR(v.min_spend)})`
          )
        : [
            '- Kode GEMAS: gratis ongkir / promo spesial untuk belanja di atas Rp 150.000',
          ];

    return `KATALOG PRODUK RESMI MAYURIENSHOP (HANYA GUNAKAN DATA INI):\n${catalogLines.join('\n')}\n\nVOUCHER PROMO AKTIF:\n${voucherLines.join('\n')}`;
  } catch {
    const fallbackLines = PRODUCTS.map(
      (p, idx) =>
        `${idx + 1}. ${p.shortTitle} | Kategori: ${p.categoryLabel} | Harga: ${formatIDR(p.price)} | Stok: ${p.stock} pcs | Halaman: /product/${p.slug}`
    );
    return `KATALOG PRODUK RESMI MAYURIENSHOP:\n${fallbackLines.join('\n')}`;
  }
}

async function callGemini(
  apiKey: string,
  systemPrompt: string,
  history: { role: 'user' | 'assistant'; text: string }[],
  userMessage: string
): Promise<string> {
  const models = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];
  const contents = [
    ...history.slice(-8).map((item) => ({
      role: item.role === 'user' ? 'user' : 'model',
      parts: [{ text: item.text }],
    })),
    {
      role: 'user',
      parts: [{ text: userMessage }],
    },
  ];

  let lastError = 'Layanan AI sedang sibuk.';

  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents,
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 650,
        },
      }),
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      lastError =
        data?.error?.message || `Gemini API error (${response.status})`;
      // Retry next model if model not found / unavailable
      if (response.status === 404 || response.status === 503) {
        continue;
      }
      throw new Error(lastError);
    }

    const candidateText =
      data?.candidates?.[0]?.content?.parts
        ?.map((part: any) => part?.text || '')
        .join('') || '';

    if (candidateText.trim()) {
      return candidateText.trim();
    }
  }

  throw new Error(lastError);
}

export async function GET(req: NextRequest) {
  const { record, guestIdToSet, isSuperAdmin } = await resolveQuotaIdentity(req);
  const res = NextResponse.json({
    success: true,
    quota: buildQuotaResponse(record, isSuperAdmin),
  });
  if (!isSuperAdmin && (guestIdToSet || record.count > 0)) {
    applyQuotaCookies(res, record, guestIdToSet);
  }
  return res;
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = (
      process.env.CS_GEMINI_API_KEY ||
      process.env.GEMINI_API_KEY ||
      ''
    ).trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          message:
            'CS_GEMINI_API_KEY belum dikonfigurasi di server. Hubungi admin toko.',
        },
        { status: 500 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = chatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message || 'Format pesan tidak valid.',
        },
        { status: 400 }
      );
    }

    const { key, guestIdToSet, record, isSuperAdmin } = await resolveQuotaIdentity(req);
    const now = Date.now();

    if (!isSuperAdmin && record.count >= CHAT_LIMIT && record.firstChatAt > 0) {
      const remainingMs = record.firstChatAt + WINDOW_MS - now;
      const quota = buildQuotaResponse(record, false);
      const res = NextResponse.json(
        {
          success: false,
          message: `Batas maksimal ${CHAT_LIMIT} chat per 24 jam sudah tercapai. Kuota akan di-reset dalam ${formatRemainingDuration(
            remainingMs
          )}.`,
          quota,
        },
        { status: 429 }
      );
      applyQuotaCookies(res, record, guestIdToSet);
      return res;
    }

    const catalogContext = await buildCatalogContext();

    const systemPrompt = [
      'Kamu adalah asisten resmi Customer Service & Stylist MayurienShop ("Little Things, Big Happiness!").',
      'Tugas utamamu:',
      '1. Menjawab pertanyaan seputar produk MayurienShop, rekomendasi styling/koleksi stationery & aksesori meja, stok, harga, varian, ukuran/format produk di katalog (mis. A5/B5/isi paket), voucher promo, cara belanja, dan pengiriman.',
      '2. Membantu pelanggan memilih produk yang paling cocok sesuai kebutuhan, selera warna/tema, atau budget mereka.',
      '',
      'ATURAN KETAT (WAJIB DIPATUHI):',
      '- DILARANG KERAS mengarang produk, harga, varian, promo, atau jumlah stok di luar data katalog resmi di bawah ini. Jika produk tidak ada di katalog atau stoknya 0, katakan dengan jujur tidak tersedia dan sarankan alternatif yang benar-benar ada di katalog.',
      '- Setiap kali menyebut atau merekomendasikan produk dari katalog, WAJIB sertakan path URL produk persis dari data katalog, contohnya: /product/pastel-cloud-daily-planner-2025 (tulis langsung tanpa format link markdown).',
      '- DILARANG menjawab topik apa pun di luar konteks MayurienShop (misalnya coding, matematika umum, politik, berita, resep masakan, atau hal umum lainnya). Jika ditanya di luar konteks toko, tolak dengan sopan dan arahkan kembali ke bantuan belanja MayurienShop.',
      '- Jawab dengan ramah, profesional, ringkas, dan tidak bertele-tele.',
      '',
      'ATURAN FORMAT TULISAN (WAJIB):',
      '- Gunakan teks polos yang rapi dan mudah dibaca.',
      '- DILARANG menggunakan tanda bintang (* atau **), pagar (#), backtick (`), atau karakter markdown aneh.',
      '- Untuk daftar/poin, gunakan angka (1., 2.) atau tanda strip (- ) di awal baris.',
      '',
      catalogContext,
    ].join('\n');

    const rawReply = await callGemini(
      apiKey,
      systemPrompt,
      parsed.data.history || [],
      parsed.data.message
    );

    const cleanReply = sanitizeAiResponse(rawReply);

    if (isSuperAdmin) {
      return NextResponse.json({
        success: true,
        reply: cleanReply,
        quota: buildQuotaResponse(record, true),
      });
    }

    const updatedRecord: QuotaRecord = {
      key,
      count: record.count + 1,
      firstChatAt: record.firstChatAt > 0 ? record.firstChatAt : now,
    };
    quotaMap.set(key, updatedRecord);

    const res = NextResponse.json({
      success: true,
      reply: cleanReply,
      quota: buildQuotaResponse(updatedRecord, false),
    });
    applyQuotaCookies(res, updatedRecord, guestIdToSet);
    return res;
  } catch (error: any) {
    console.error('CS AI chat error:', error);
    return NextResponse.json(
      {
        success: false,
        message:
          error?.message ||
          'Maaf, layanan CS AI sedang mengalami kendala. Silakan coba lagi sebentar.',
      },
      { status: 500 }
    );
  }
}
