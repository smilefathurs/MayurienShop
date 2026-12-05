import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient, getAuthenticatedProfile } from '@/lib/supabase/server';

const createCategorySchema = z.object({
  title: z.string().min(2, 'Nama kategori minimal 2 karakter'),
  slug: z.string().optional(),
  catalogLabel: z.string().optional(),
  subtitle: z.string().optional(),
  imageUrl: z.string().optional(),
});

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();

    const [{ data: categories, error: catErr }, { data: products, error: prodErr }] =
      await Promise.all([
        supabase.from('categories').select('*'),
        supabase.from('products').select('category_slug'),
      ]);

    if (catErr || prodErr) {
      return NextResponse.json(
        { success: false, message: catErr?.message || prodErr?.message || 'Gagal memuat kategori.' },
        { status: 500 }
      );
    }

    const counts: Record<string, number> = {};
    for (const p of products || []) {
      counts[p.category_slug] = (counts[p.category_slug] || 0) + 1;
    }

    const totalProducts = (products || []).length;

    const mappedCategories = (categories || []).map((c: any) => {
      const count = counts[c.slug] || 0;
      return {
        slug: c.slug,
        title: c.title,
        catalogLabel: c.catalog_label,
        subtitle: c.subtitle,
        imageUrl: c.image_url,
        accentBg: c.accent_bg,
        hoverText: c.hover_text,
        count,
        countLabel: `${count} Item Pilihan`,
      };
    });

    const categoriesWithAll = [
      {
        slug: 'all',
        title: 'Semua Kategori',
        catalogLabel: 'Semua Kategori',
        subtitle: 'Koleksi lengkap MayurienShop',
        countLabel: `${totalProducts} Item Pilihan`,
        count: totalProducts,
        imageUrl: mappedCategories[0]?.imageUrl || '',
        accentBg: 'bg-[#eaddff] dark:bg-[#4f348d]',
        hoverText: 'group-hover:bg-[#674ba7] group-hover:text-white',
      },
      ...mappedCategories,
    ];

    return NextResponse.json({
      success: true,
      categories: categoriesWithAll,
    });
  } catch (error) {
    console.error('List categories error:', error);
    return NextResponse.json({ success: false, message: 'Gagal memuat kategori.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { supabase, user, profile } = await getAuthenticatedProfile(req);
    if (!user || profile?.role !== 'admin') {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Memerlukan hak Admin.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = createCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || 'Data kategori tidak valid.' },
        { status: 400 }
      );
    }

    const title = parsed.data.title.trim();
    const rawSlug = (parsed.data.slug?.trim() || title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!rawSlug || rawSlug === 'all') {
      return NextResponse.json(
        { success: false, message: 'Slug kategori tidak valid.' },
        { status: 400 }
      );
    }

    const { data: existing } = await supabase
      .from('categories')
      .select('slug')
      .eq('slug', rawSlug)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { success: false, message: `Kategori dengan slug "${rawSlug}" sudah ada.` },
        { status: 409 }
      );
    }

    const catalogLabel = parsed.data.catalogLabel?.trim() || title;
    const subtitle = parsed.data.subtitle?.trim() || 'Koleksi pilihan MayurienShop';
    const imageUrl = parsed.data.imageUrl?.trim() || '';
    const accentBg = 'bg-[#eaddff] dark:bg-[#4f348d]';
    const hoverText = 'group-hover:bg-[#674ba7] group-hover:text-white';

    const { data: inserted, error } = await supabase
      .from('categories')
      .insert({
        slug: rawSlug,
        title,
        catalog_label: catalogLabel,
        subtitle,
        image_url: imageUrl,
        accent_bg: accentBg,
        hover_text: hoverText,
      })
      .select()
      .single();

    if (error || !inserted) {
      return NextResponse.json(
        { success: false, message: error?.message || 'Gagal menyimpan kategori baru.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        category: {
          slug: inserted.slug,
          title: inserted.title,
          catalogLabel: inserted.catalog_label,
          subtitle: inserted.subtitle || '',
          imageUrl: inserted.image_url || '',
          accentBg: inserted.accent_bg || accentBg,
          hoverText: inserted.hover_text || hoverText,
          count: 0,
          countLabel: '0 Item Pilihan',
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create category error:', error);
    return NextResponse.json(
      { success: false, message: 'Terjadi kesalahan saat membuat kategori.' },
      { status: 500 }
    );
  }
}
