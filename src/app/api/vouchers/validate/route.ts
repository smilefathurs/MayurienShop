import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { code, subtotal = 0 } = body;

    if (!code || typeof code !== 'string') {
      return NextResponse.json({ success: false, message: 'Kode voucher harus diisi.' }, { status: 400 });
    }

    const cleanCode = code.trim().toUpperCase();
    const supabase = await createServerSupabaseClient(req);

    const { data: voucher, error } = await supabase
      .from('vouchers')
      .select('*')
      .eq('code', cleanCode)
      .eq('is_active', true)
      .single();

    if (error || !voucher) {
      return NextResponse.json(
        {
          success: false,
          message: 'Kode voucher tidak ditemukan atau sudah tidak aktif. Coba gunakan: GEMAS15 atau GEMAS ✨',
        },
        { status: 404 }
      );
    }

    if (voucher.expires_at && new Date(voucher.expires_at) < new Date()) {
      return NextResponse.json(
        { success: false, message: 'Kode voucher sudah kedaluwarsa.' },
        { status: 400 }
      );
    }

    if (voucher.min_spend > 0 && subtotal < voucher.min_spend) {
      return NextResponse.json(
        {
          success: false,
          message: `Minimal belanja untuk voucher ini adalah Rp ${Number(voucher.min_spend).toLocaleString('id-ID')}.`,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Voucher ${voucher.code} berhasil dipasang! 🎉`,
      voucher: {
        code: voucher.code,
        discount: voucher.discount,
        minSpend: voucher.min_spend,
      },
    });
  } catch (error) {
    console.error('Validate voucher error:', error);
    return NextResponse.json({ success: false, message: 'Gagal memvalidasi voucher.' }, { status: 500 });
  }
}
