import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';

export async function POST(req: NextRequest) {
  try {
    ensureSeeded();
    const body = await req.json();
    const { code, subtotal = 0 } = body;

    if (!code || typeof code !== 'string') {
      return NextResponse.json({ success: false, message: 'Kode voucher harus diisi.' }, { status: 400 });
    }

    const cleanCode = code.trim().toUpperCase();
    const voucher = db.prepare('SELECT * FROM vouchers WHERE code = ? AND is_active = 1').get(cleanCode) as any;

    if (!voucher) {
      return NextResponse.json(
        {
          success: false,
          message: 'Kode voucher tidak ditemukan atau sudah tidak aktif. Coba gunakan: GEMAS15 atau GEMAS ✨',
        },
        { status: 404 }
      );
    }

    if (voucher.min_spend > 0 && subtotal < voucher.min_spend) {
      return NextResponse.json(
        {
          success: false,
          message: `Minimal belanja untuk voucher ini adalah Rp ${voucher.min_spend.toLocaleString('id-ID')}.`,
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
