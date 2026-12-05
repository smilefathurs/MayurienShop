import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: vouchers, error } = await supabase
      .from('vouchers')
      .select('code, discount, min_spend')
      .eq('is_active', true);

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, vouchers: vouchers || [] });
  } catch (error) {
    console.error('List vouchers error:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil daftar voucher.' }, { status: 500 });
  }
}
