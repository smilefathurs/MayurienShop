import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient, getAuthenticatedProfile } from '@/lib/supabase/server';
import { formatProductRow } from '@/lib/products';

export async function GET(req: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient(req);
    const sp = req.nextUrl.searchParams;
    const category = sp.get('category');
    const q = sp.get('q');
    const minPrice = sp.get('minPrice');
    const maxPrice = sp.get('maxPrice');
    const readyStockOnly = sp.get('readyStockOnly');
    const highRating = sp.get('highRating');
    const sort = sp.get('sort');
    const statusParam = sp.get('status');
    const includeAll = sp.get('includeAll') === 'true';
    const page = sp.get('page') || '1';
    const limit = sp.get('limit') || '8';

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(50, parseInt(limit, 10) || 8));
    const from = (pageNum - 1) * limitNum;
    const to = from + limitNum - 1;

    let isAdmin = false;
    if (includeAll || (statusParam && statusParam !== 'published')) {
      const auth = await getAuthenticatedProfile(req);
      isAdmin = auth.profile?.role === 'admin';
    }

    let query = supabase.from('products').select('*', { count: 'exact' });

    if (isAdmin) {
      if (statusParam && statusParam !== 'all') {
        query = query.eq('status', statusParam);
      }
    } else {
      query = query.eq('status', 'published');
    }

    if (category && category !== 'all') {
      query = query.eq('category_slug', category);
    }

    if (q && q.trim()) {
      const term = q.trim();
      query = query.or(`title.ilike.%${term}%,short_title.ilike.%${term}%,description.ilike.%${term}%`);
    }

    if (minPrice) {
      const minVal = parseInt(minPrice, 10);
      if (!isNaN(minVal)) query = query.gte('price', minVal);
    }

    if (maxPrice) {
      const maxVal = parseInt(maxPrice, 10);
      if (!isNaN(maxVal)) query = query.lte('price', maxVal);
    }

    if (readyStockOnly === 'true' || readyStockOnly === '1') {
      query = query.gt('stock', 0);
    }

    if (highRating === 'true' || highRating === '1') {
      query = query.gte('rating', 4.8);
    }

    if (sort === 'price-asc') {
      query = query.order('price', { ascending: true });
    } else if (sort === 'price-desc') {
      query = query.order('price', { ascending: false });
    } else if (sort === 'newest') {
      query = query.order('is_new_arrival', { ascending: false }).order('created_at', { ascending: false });
    } else if (sort === 'popular') {
      query = query.order('sold_count', { ascending: false }).order('rating', { ascending: false });
    } else {
      query = query.order('created_at', { ascending: false });
    }

    const { data: rows, count, error } = await query.range(from, to);

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    const total = count ?? 0;

    return NextResponse.json({
      success: true,
      products: (rows || []).map(formatProductRow),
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
    const { supabase, user, profile } = await getAuthenticatedProfile(req);
    if (!user || profile?.role !== 'admin') {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Tindakan ini memerlukan hak Admin.' },
        { status: 403 }
      );
    }

    const p = await req.json();
    const id = p.id || `prod-${Date.now()}`;
    const slug = p.slug || p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    const { error } = await supabase.from('products').insert({
      id,
      slug,
      title: p.title,
      short_title: p.shortTitle || p.title,
      category_slug: p.categorySlug,
      category_label: p.categoryLabel || 'STATIONERY',
      badge_text: p.badgeText || null,
      badge_style: p.badgeStyle || null,
      second_badge_text: p.secondBadgeText || null,
      price: p.price,
      compare_at_price: p.compareAtPrice || null,
      rating: p.rating || 5.0,
      review_count: p.reviewCount || 0,
      sold_count: p.soldCount || 0,
      stock: p.stock ?? 10,
      stock_note: p.stockNote || null,
      short_subtitle: p.shortSubtitle || '',
      description: p.description || '',
      highlights: p.highlights || [],
      image_url: p.imageUrl || '',
      gallery: p.gallery || [],
      color_variants: p.colorVariants || [{ id: 'std', label: 'Standard' }],
      layout_variants: p.layoutVariants || null,
      specs: p.specs || [],
      is_trending: Boolean(p.isTrending),
      is_new_arrival: Boolean(p.isNewArrival),
      is_pre_order: Boolean(p.isPreOrder),
      status: p.status === 'draft' || p.status === 'trash' ? p.status : 'published',
    });

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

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
