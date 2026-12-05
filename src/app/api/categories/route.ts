import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';

export async function GET() {
  try {
    ensureSeeded();
    const rows = db.prepare(`
      SELECT 
        c.slug,
        c.title,
        c.catalog_label as catalogLabel,
        c.subtitle,
        c.image_url as imageUrl,
        c.accent_bg as accentBg,
        c.hover_text as hoverText,
        COUNT(p.id) as count
      FROM categories c
      LEFT JOIN products p ON c.slug = p.category_slug
      GROUP BY c.slug
    `).all() as any[];

    const totalProducts = db.prepare('SELECT COUNT(*) as total FROM products').get() as { total: number };

    const categoriesWithAll = [
      {
        slug: 'all',
        title: 'Semua Kategori',
        catalogLabel: 'Semua Kategori',
        subtitle: 'Koleksi lengkap MayurienShop',
        countLabel: `${totalProducts.total} Item Pilihan`,
        count: totalProducts.total,
        imageUrl: rows[0]?.imageUrl || '',
        accentBg: 'bg-[#eaddff] dark:bg-[#4f348d]',
        hoverText: 'group-hover:bg-[#674ba7] group-hover:text-white',
      },
      ...rows.map((r) => ({
        ...r,
        countLabel: `${r.count} Item Pilihan`,
      })),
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
