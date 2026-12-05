import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedProfile } from '@/lib/supabase/server';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, user, profile } = await getAuthenticatedProfile(req);
    if (!user || profile?.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
    }

    const { id } = await context.params;
    const body = await req.json();
    const updates: Record<string, any> = {};
    if (body.is_active !== undefined) updates.is_active = Boolean(body.is_active);
    if (body.discount !== undefined) updates.discount = Number(body.discount);
    if (body.min_spend !== undefined) updates.min_spend = Number(body.min_spend);

    const { error } = await supabase.from('vouchers').update(updates).eq('id', id);
    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: 'Voucher berhasil diperbarui.' });
  } catch (error) {
    console.error('Update voucher error:', error);
    return NextResponse.json({ success: false, message: 'Gagal memperbarui voucher.' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, user, profile } = await getAuthenticatedProfile(req);
    if (!user || profile?.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
    }

    const { id } = await context.params;
    const { error } = await supabase.from('vouchers').delete().eq('id', id);
    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: 'Voucher berhasil dihapus.' });
  } catch (error) {
    console.error('Delete voucher error:', error);
    return NextResponse.json({ success: false, message: 'Gagal menghapus voucher.' }, { status: 500 });
  }
}
