import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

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
