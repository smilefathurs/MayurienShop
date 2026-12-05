import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { getAuthenticatedProfile } from '@/lib/supabase/server';

const createUserSchema = z.object({
  fullName: z.string().min(2, 'Nama minimal 2 karakter'),
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
  phone: z.string().optional(),
  role: z.enum(['customer', 'admin']).default('customer'),
  tier: z.string().optional(),
  points: z.number().int().nonnegative().optional(),
});

function isSuperAdminProfile(profile: { role?: string; tier?: string } | null): boolean {
  if (!profile) return false;
  return (
    profile.role === 'super_admin' ||
    (profile.role === 'admin' && (profile.tier || '').toLowerCase() === 'super admin')
  );
}

export async function GET(req: NextRequest) {
  try {
    const { supabase, user, profile } = await getAuthenticatedProfile(req);
    if (!user || (profile?.role !== 'admin' && profile?.role !== 'super_admin')) {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Memerlukan hak Admin.' },
        { status: 403 }
      );
    }

    let query = supabase
      .from('profiles')
      .select('id, email, full_name, phone, role, points, tier, created_at')
      .order('created_at', { ascending: false });

    // Admin Toko cannot view/manage Admin or Super Admin accounts
    if (!isSuperAdminProfile(profile)) {
      query = query.neq('role', 'admin').neq('role', 'super_admin');
    }

    const { data: users, error } = await query;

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
    if (!user || (profile?.role !== 'admin' && profile?.role !== 'super_admin')) {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Memerlukan hak Admin.' },
        { status: 403 }
      );
    }

    const { id, tier, points } = await req.json();
    if (!id) {
      return NextResponse.json({ success: false, message: 'ID user wajib diisi.' }, { status: 400 });
    }

    const { data: targetUser } = await supabase
      .from('profiles')
      .select('id, role')
      .eq('id', id)
      .maybeSingle();

    if (
      (targetUser?.role === 'admin' || targetUser?.role === 'super_admin') &&
      !isSuperAdminProfile(profile)
    ) {
      return NextResponse.json(
        { success: false, message: 'Hanya Super Admin yang dapat mengelola akun Admin.' },
        { status: 403 }
      );
    }

    const updates: Record<string, any> = {};
    if (tier === 'Member Reguler' || tier === 'VIP Member') updates.tier = tier;
    if (
      isSuperAdminProfile(profile) &&
      (tier === 'Super Admin' || tier === 'Admin Toko')
    ) {
      updates.tier = tier;
    }
    if (points !== undefined) updates.points = Math.max(0, Number(points));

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

export async function POST(req: NextRequest) {
  try {
    const { supabase, user, profile } = await getAuthenticatedProfile(req);
    if (!user || (profile?.role !== 'admin' && profile?.role !== 'super_admin')) {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Memerlukan hak Admin.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || 'Data akun tidak valid.',
        },
        { status: 400 }
      );
    }

    const { fullName, email, password, phone, role, tier, points } = parsed.data;
    if (role === 'admin' && !isSuperAdminProfile(profile)) {
      return NextResponse.json(
        { success: false, message: 'Hanya Super Admin yang dapat menambahkan akun Admin.' },
        { status: 403 }
      );
    }
    const cleanEmail = email.trim().toLowerCase();
    const defaultTier = role === 'admin' ? tier || 'Super Admin' : tier || 'Member Reguler';
    const defaultPoints = points ?? (role === 'admin' ? 9999 : 100);

    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.SUPABASE_PROJECT_URL ||
      '';
    const supabaseAnonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_PUBLISHABLE_ ||
      '';
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

    let createdUserId = '';
    let needsEmailConfirmation = false;

    if (serviceRoleKey) {
      const adminClient = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await adminClient.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName.trim(),
          phone: phone?.trim() || null,
        },
      });
      if (error || !data.user) {
        return NextResponse.json(
          { success: false, message: error?.message || 'Gagal membuat user di Supabase.' },
          { status: 400 }
        );
      }
      createdUserId = data.user.id;
    } else {
      const statelessClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await statelessClient.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            phone: phone?.trim() || null,
          },
        },
      });
      if (error || !data.user) {
        return NextResponse.json(
          { success: false, message: error?.message || 'Gagal membuat user di Supabase.' },
          { status: 400 }
        );
      }
      createdUserId = data.user.id;
      needsEmailConfirmation = !data.session;
    }

    // Update profile role, tier, and points as authenticated admin (allowed by RLS is_admin())
    const { data: updatedProfile, error: profError } = await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim(),
        phone: phone?.trim() || null,
        role,
        tier: defaultTier,
        points: defaultPoints,
      })
      .eq('id', createdUserId)
      .select('id, email, full_name, phone, role, points, tier, created_at')
      .single();

    if (profError) {
      return NextResponse.json(
        {
          success: false,
          message: `User dibuat di Auth, namun gagal memperbarui profil: ${profError.message}`,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        needsEmailConfirmation,
        message: needsEmailConfirmation
          ? `Akun ${role} (${cleanEmail}) berhasil dibuat! Cek email untuk konfirmasi sebelum login.`
          : `Akun ${role} (${cleanEmail}) berhasil ditambahkan! 🎉`,
        user: updatedProfile,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Admin create user error:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal menambahkan akun baru.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { supabase, user, profile } = await getAuthenticatedProfile(req);
    if (!user || !isSuperAdminProfile(profile)) {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Hanya Super Admin yang dapat menghapus akun Admin.' },
        { status: 403 }
      );
    }

    const url = new URL(req.url);
    let targetId = url.searchParams.get('id') || '';
    if (!targetId) {
      try {
        const body = await req.json();
        targetId = body?.id || '';
      } catch {
        // ignore empty body
      }
    }

    if (!targetId) {
      return NextResponse.json({ success: false, message: 'ID akun wajib diisi.' }, { status: 400 });
    }

    if (targetId === user.id) {
      return NextResponse.json(
        { success: false, message: 'Tidak dapat menghapus akun Anda sendiri.' },
        { status: 400 }
      );
    }

    const { data: targetUser } = await supabase
      .from('profiles')
      .select('id, email, full_name, role')
      .eq('id', targetId)
      .maybeSingle();

    if (!targetUser) {
      return NextResponse.json({ success: false, message: 'Akun tidak ditemukan.' }, { status: 404 });
    }

    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.SUPABASE_PROJECT_URL ||
      '';
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

    if (serviceRoleKey) {
      const adminClient = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error: delAuthErr } = await adminClient.auth.admin.deleteUser(targetId);
      if (delAuthErr) {
        return NextResponse.json(
          { success: false, message: delAuthErr.message || 'Gagal menghapus user dari Supabase Auth.' },
          { status: 500 }
        );
      }
      return NextResponse.json({
        success: true,
        message: `Akun ${targetUser.full_name} berhasil dihapus permanen.`,
      });
    }

    const { error: delProfileErr, count } = await supabase
      .from('profiles')
      .delete({ count: 'exact' })
      .eq('id', targetId);

    if (delProfileErr || !count) {
      return NextResponse.json(
        {
          success: false,
          message:
            delProfileErr?.message ||
            'Penghapusan akun memerlukan SUPABASE_SERVICE_ROLE_KEY di .env atau policy DELETE di Supabase.',
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Akun ${targetUser.full_name} berhasil dihapus.`,
    });
  } catch (error) {
    console.error('Admin delete user error:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal menghapus akun.' },
      { status: 500 }
    );
  }
}
