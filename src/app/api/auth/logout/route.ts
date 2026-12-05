import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient(req);
    await supabase.auth.signOut();
    return NextResponse.json({ success: true, message: 'Berhasil keluar dari akun.' });
  } catch (error) {
    console.error('Logout error:', error);
    return NextResponse.json({ success: false, message: 'Gagal logout.' }, { status: 500 });
  }
}
