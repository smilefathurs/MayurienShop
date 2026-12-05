import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';
import { getAuthUser } from '@/lib/auth';
import { formatProductRow } from '@/lib/products';

export async function GET(req: NextRequest) {
  try {
    ensureSeeded();
    const sp = req.nextUrl.searchParams;
    const category = sp.get('category');
    const q = sp.get('q');
    const minPrice = sp.get('minPrice');
    const maxPrice = sp.get('maxPrice');
    const readyStockOnly = sp.get('readyStockOnly');
    const highRating = sp.get('highRating');
    const sort = sp.get('sort');
    const page = sp.get('page') || '1';
    const limit = sp.get('limit') || '8';

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(50, parseInt(limit, 10) || 8));
    const offset = (pageNum - 1) * limitNum;

    const conditions: string[] = [];
    const params: any[] = [];

    if (category && category !== 'all') {
      conditions.push('category_slug = ?');
      params.push(category);
    }

    if (q && q.trim()) {
      const searchTerm = `%${q.trim().toLowerCase()}%`;
      conditions.push('(LOWER(title) LIKE ? OR LOWER(short_title) LIKE ? OR LOWER(description) LIKE ?)');
      params.push(searchTerm, searchTerm, searchTerm);
    }

    if (minPrice) {
      const minVal = parseInt(minPrice, 10);
      if (!isNaN(minVal)) {
        conditions.push('price >= ?');
        params.push(minVal);
      }
    }

    if (maxPrice) {
      const maxVal = parseInt(maxPrice, 10);
      if (!isNaN(maxVal)) {
        conditions.push('price <= ?');
        params.push(maxVal);
      }
    }

    if (readyStockOnly === 'true' || readyStockOnly === '1') {
      conditions.push('stock > 0');
    }

    if (highRating === 'true' || highRating === '1') {
      conditions.push('rating >= 4.8');
    }

    let orderBy = 'created_at DESC';
    if (sort === 'price-asc') orderBy = 'price ASC';
    else if (sort === 'price-desc') orderBy = 'price DESC';
    else if (sort === 'newest') orderBy = 'is_new_arrival DESC, created_at DESC';
    else if (sort === 'popular') orderBy = 'sold_count DESC, rating DESC';

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countSql = `SELECT COUNT(*) as total FROM products ${whereClause}`;
    const totalRow = db.prepare(countSql).get(...params) as { total: number };
    const total = totalRow.total;

    const dataSql = `SELECT * FROM products ${whereClause} ORDER BY ${orderBy} LIMIT ? OFFSET ?`;
    const rows = db.prepare(dataSql).all(...params, limitNum, offset) as any[];

    const products = rows.map(formatProductRow);

    return NextResponse.json({
      success: true,
      products,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (error) {
    console.error('List products error:', error);
    return NextResponse.json({ success: false, message: 'Gagal memuat katalog produk.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    ensureSeeded();
    const user = getAuthUser(req);
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Tindakan ini memerlukan hak Admin.' }, { status: 403 });
    }

    const p = await req.json();
    const id = p.id || `prod-${Date.now()}`;
    const slug = p.slug || p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    db.prepare(`
      INSERT INTO products (
        id, slug, title, short_title, category_slug, category_label,
        badge_text, badge_style, second_badge_text, price, compare_at_price,
        rating, review_count, sold_count, stock, stock_note, short_subtitle,
        description, highlights, image_url, gallery, color_variants, layout_variants,
        specs, is_trending, is_new_arrival, is_pre_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      slug,
      p.title,
      p.shortTitle || p.title,
      p.categorySlug,
      p.categoryLabel || 'STATIONERY',
      p.badgeText || null,
      p.badgeStyle || null,
      p.secondBadgeText || null,
      p.price,
      p.compareAtPrice || null,
      p.rating || 5.0,
      p.reviewCount || 0,
      p.soldCount || 0,
      p.stock || 10,
      p.stockNote || null,
      p.shortSubtitle || '',
      p.description || '',
      JSON.stringify(p.highlights || []),
      p.imageUrl || '',
      JSON.stringify(p.gallery || []),
      JSON.stringify(p.colorVariants || [{ id: 'std', label: 'Standard' }]),
      p.layoutVariants ? JSON.stringify(p.layoutVariants) : null,
      JSON.stringify(p.specs || []),
      p.isTrending ? 1 : 0,
      p.isNewArrival ? 1 : 0,
      p.isPreOrder ? 1 : 0
    );

    return NextResponse.json(
      {
        success: true,
        message: 'Produk berhasil ditambahkan!',
        productId: id,
        slug,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create product error:', error);
    return NextResponse.json({ success: false, message: 'Gagal menambahkan produk baru.' }, { status: 500 });
  }
}
