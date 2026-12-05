import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedProfile } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  try {
    const { supabase, user, profile } = await getAuthenticatedProfile(req);
    if (!user || profile?.role !== 'admin') {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Memerlukan hak Admin.' },
        { status: 403 }
      );
    }

    const { data: users, error } = await supabase
      .from('profiles')
      .select('id, email, full_name, phone, role, points, tier, created_at')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, users: users || [] });
  } catch (error) {
    console.error('Admin list users error:', error);
    return NextResponse.json({ success: false, message: 'Gagal memuat data pelanggan.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { supabase, user, profile } = await getAuthenticatedProfile(req);
    if (!user || profile?.role !== 'admin') {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Memerlukan hak Admin.' },
        { status: 403 }
      );
    }

    const { id, tier, points, role } = await req.json();
    if (!id) {
      return NextResponse.json({ success: false, message: 'ID user wajib diisi.' }, { status: 400 });
    }

    const updates: Record<string, any> = {};
    if (tier !== undefined) updates.tier = tier;
    if (points !== undefined) updates.points = Math.max(0, Number(points));
    if (role === 'admin' || role === 'customer') updates.role = role;

    const { error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', id);

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: 'Data pelanggan berhasil diperbarui.' });
  } catch (error) {
    console.error('Admin update user error:', error);
    return NextResponse.json({ success: false, message: 'Gagal memperbarui data pelanggan.' }, { status: 500 });
  }
}
