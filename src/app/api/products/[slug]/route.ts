import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';
import { getAuthUser } from '@/lib/auth';
import { formatProductRow } from '@/lib/products';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    ensureSeeded();
    const { slug } = await context.params;
    const row = db.prepare('SELECT * FROM products WHERE slug = ? OR id = ?').get(slug, slug) as any;

    if (!row) {
      return NextResponse.json({ success: false, message: 'Produk tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      product: formatProductRow(row),
    });
  } catch (error) {
    console.error('Get product error:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil detail produk.' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    ensureSeeded();
    const user = getAuthUser(req);
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Tindakan ini memerlukan hak Admin.' }, { status: 403 });
    }

    const { slug: id } = await context.params;
    const p = await req.json();

    const existing = db.prepare('SELECT id FROM products WHERE id = ? OR slug = ?').get(id, id) as { id: string } | undefined;
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Produk tidak ditemukan.' }, { status: 404 });
    }

    db.prepare(`
      UPDATE products SET
        title = COALESCE(?, title),
        short_title = COALESCE(?, short_title),
        price = COALESCE(?, price),
        compare_at_price = COALESCE(?, compare_at_price),
        stock = COALESCE(?, stock),
        stock_note = COALESCE(?, stock_note),
        description = COALESCE(?, description)
      WHERE id = ?
    `).run(
      p.title || null,
      p.shortTitle || null,
      p.price || null,
      p.compareAtPrice || null,
      p.stock !== undefined ? p.stock : null,
      p.stockNote || null,
      p.description || null,
      existing.id
    );

    return NextResponse.json({ success: true, message: 'Produk berhasil diperbarui!' });
  } catch (error) {
    console.error('Update product error:', error);
    return NextResponse.json({ success: false, message: 'Gagal memperbarui produk.' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    ensureSeeded();
    const user = getAuthUser(req);
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Tindakan ini memerlukan hak Admin.' }, { status: 403 });
    }

    const { slug: id } = await context.params;
    db.prepare('DELETE FROM products WHERE id = ? OR slug = ?').run(id, id);
    return NextResponse.json({ success: true, message: 'Produk berhasil dihapus.' });
  } catch (error) {
    console.error('Delete product error:', error);
    return NextResponse.json({ success: false, message: 'Gagal menghapus produk.' }, { status: 500 });
  }
}
