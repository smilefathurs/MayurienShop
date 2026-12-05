import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';

const loginSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || 'Input tidak valid', errors: parsed.error.issues },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const supabase = await createServerSupabaseClient(req);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        {
          success: false,
          message:
            error?.message === 'Email not confirmed'
              ? 'Email belum dikonfirmasi. Cek inbox emailmu atau konfirmasi via Supabase Dashboard.'
              : 'Email atau password salah.',
        },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();

    const fullName =
      profile?.full_name ||
      (data.user.user_metadata?.full_name as string) ||
      data.user.email?.split('@')[0] ||
      'Member Mayurien';

    return NextResponse.json({
      success: true,
      message: `Selamat datang kembali, ${fullName}! 💜`,
      token: data.session?.access_token || '',
      user: {
        id: data.user.id,
        email: data.user.email || email.toLowerCase(),
        fullName,
        phone: profile?.phone || '',
        role: profile?.role || 'customer',
        points: profile?.points ?? 100,
        tier: profile?.tier || 'Member Reguler',
      },
    });
  } catch (error) {
    console.error('Supabase login error:', error);
    return NextResponse.json(
      { success: false, message: 'Terjadi kesalahan server saat login.' },
      { status: 500 }
    );
  }
}
