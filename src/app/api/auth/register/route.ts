import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';

const registerSchema = z.object({
  fullName: z.string().min(2, 'Nama minimal 2 karakter'),
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
  phone: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || 'Input tidak valid', errors: parsed.error.issues },
        { status: 400 }
      );
    }

    const { fullName, email, password, phone } = parsed.data;
    const supabase = await createServerSupabaseClient(req);

    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: {
          full_name: fullName,
          phone: phone || null,
        },
      },
    });

    if (error) {
      return NextResponse.json(
        { success: false, message: error.message || 'Gagal mendaftarkan akun.' },
        { status: 400 }
      );
    }

    if (!data.user) {
      return NextResponse.json(
        { success: false, message: 'Gagal membuat akun di Supabase.' },
        { status: 400 }
      );
    }

    const needsEmailConfirmation = !data.session;

    return NextResponse.json(
      {
        success: true,
        needsEmailConfirmation,
        message: needsEmailConfirmation
          ? 'Pendaftaran berhasil! Silakan cek email untuk verifikasi akun sebelum login.'
          : 'Pendaftaran akun berhasil! Selamat datang di MayurienShop ✨',
        token: data.session?.access_token || '',
        user: {
          id: data.user.id,
          email: data.user.email || email.toLowerCase(),
          fullName,
          phone: phone || '',
          role: 'customer',
          points: 100,
          tier: 'Member Reguler',
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Supabase register error:', error);
    return NextResponse.json(
      { success: false, message: 'Terjadi kesalahan server saat mendaftar.' },
      { status: 500 }
    );
  }
}
