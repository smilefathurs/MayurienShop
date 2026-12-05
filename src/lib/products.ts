function parseJsonField<T>(val: unknown, fallback: T): T {
  if (val == null) return fallback;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }
  return val as T;
}

export function formatProductRow(row: any) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    shortTitle: row.short_title,
    categorySlug: row.category_slug,
    categoryLabel: row.category_label,
    badgeText: row.badge_text || undefined,
    badgeStyle: row.badge_style || undefined,
    secondBadgeText: row.second_badge_text || undefined,
    price: Number(row.price),
    compareAtPrice: row.compare_at_price != null ? Number(row.compare_at_price) : undefined,
    rating: Number(row.rating),
    reviewCount: Number(row.review_count),
    soldCount: Number(row.sold_count),
    stock: Number(row.stock),
    stockNote: row.stock_note || undefined,
    shortSubtitle: row.short_subtitle || '',
    description: row.description,
    highlights: parseJsonField<string[]>(row.highlights, []),
    imageUrl: row.image_url,
    gallery: parseJsonField<{ url: string; alt: string }[]>(row.gallery, []),
    colorVariants: parseJsonField<{ id: string; label: string; colorHex?: string }[]>(row.color_variants, []),
    layoutVariants: row.layout_variants ? parseJsonField<string[]>(row.layout_variants, []) : undefined,
    specs: parseJsonField<{ label: string; value: string }[]>(row.specs, []),
    isTrending: Boolean(row.is_trending),
    isNewArrival: Boolean(row.is_new_arrival),
    isPreOrder: Boolean(row.is_pre_order),
    status: (row.status as 'published' | 'draft' | 'trash') || 'published',
    createdAt: row.created_at,
  };
}
