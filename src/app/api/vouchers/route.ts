import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient, getAuthenticatedProfile } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  try {
    const includeAll = req.nextUrl.searchParams.get('all') === 'true';
    const { supabase, profile } = await getAuthenticatedProfile(req);
    const isAdmin = profile?.role === 'admin';

    let query = supabase
      .from('vouchers')
      .select('id, code, discount, min_spend, is_active, expires_at, created_at')
      .order('created_at', { ascending: false });

    if (!includeAll || !isAdmin) {
      query = query.eq('is_active', true);
    }

    const { data: vouchers, error } = await query;

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, vouchers: vouchers || [] });
  } catch (error) {
    console.error('List vouchers error:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil daftar voucher.' }, { status: 500 });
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

    const { code, discount, min_spend = 0 } = await req.json();
    if (!code || !discount || Number(discount) <= 0) {
      return NextResponse.json(
        { success: false, message: 'Kode voucher dan nominal diskon (> 0) wajib diisi.' },
        { status: 400 }
      );
    }

    const cleanCode = String(code).trim().toUpperCase();
    const id = `vouch-${Date.now()}`;

    const { data, error } = await supabase
      .from('vouchers')
      .insert({
        id,
        code: cleanCode,
        discount: Number(discount),
        min_spend: Math.max(0, Number(min_spend)),
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    return NextResponse.json(
      { success: true, message: `Voucher ${cleanCode} berhasil dibuat!`, voucher: data },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create voucher error:', error);
    return NextResponse.json({ success: false, message: 'Gagal membuat voucher.' }, { status: 500 });
  }
}
