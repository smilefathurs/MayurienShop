import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';

export async function GET() {
  try {
    ensureSeeded();
    const vouchers = db.prepare('SELECT code, discount, min_spend FROM vouchers WHERE is_active = 1').all() as any[];
    return NextResponse.json({ success: true, vouchers });
  } catch (error) {
    console.error('List vouchers error:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil daftar voucher.' }, { status: 500 });
  }
}
