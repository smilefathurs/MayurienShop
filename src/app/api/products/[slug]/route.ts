import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient, getAuthenticatedProfile } from '@/lib/supabase/server';
import { formatProductRow } from '@/lib/products';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createServerSupabaseClient(req);

    const { data: row, error } = await supabase
      .from('products')
      .select('*')
      .or(`slug.eq.${slug},id.eq.${slug}`)
      .single();

    if (error || !row) {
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
    const { supabase, user, profile } = await getAuthenticatedProfile(req);
    if (!user || profile?.role !== 'admin') {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Tindakan ini memerlukan hak Admin.' },
        { status: 403 }
      );
    }

    const { slug: id } = await context.params;
    const p = await req.json();

    const updates: Record<string, any> = {};
    if (p.title !== undefined) updates.title = p.title;
    if (p.shortTitle !== undefined) updates.short_title = p.shortTitle;
    if (p.price !== undefined) updates.price = p.price;
    if (p.compareAtPrice !== undefined) updates.compare_at_price = p.compareAtPrice;
    if (p.stock !== undefined) updates.stock = p.stock;
    if (p.stockNote !== undefined) updates.stock_note = p.stockNote;
    if (p.description !== undefined) updates.description = p.description;

    const { error } = await supabase
      .from('products')
      .update(updates)
      .or(`id.eq.${id},slug.eq.${id}`);

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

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
    const { supabase, user, profile } = await getAuthenticatedProfile(req);
    if (!user || profile?.role !== 'admin') {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Tindakan ini memerlukan hak Admin.' },
        { status: 403 }
      );
    }

    const { slug: id } = await context.params;
    const { error } = await supabase
      .from('products')
      .delete()
      .or(`id.eq.${id},slug.eq.${id}`);

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: 'Produk berhasil dihapus.' });
  } catch (error) {
    console.error('Delete product error:', error);
    return NextResponse.json({ success: false, message: 'Gagal menghapus produk.' }, { status: 500 });
  }
}
