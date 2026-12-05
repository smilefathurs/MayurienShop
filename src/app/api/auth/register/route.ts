import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { db } from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';
import { JWT_SECRET } from '@/lib/auth';

const registerSchema = z.object({
  fullName: z.string().min(2, 'Nama minimal 2 karakter'),
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
  phone: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    ensureSeeded();
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, errors: parsed.error.issues }, { status: 400 });
    }

    const { fullName, email, password, phone } = parsed.data;

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
    if (existing) {
      return NextResponse.json(
        { success: false, message: 'Email sudah terdaftar. Silakan gunakan email lain atau login.' },
        { status: 400 }
      );
    }

    const id = `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const passwordHash = bcrypt.hashSync(password, 10);

    db.prepare(`
      INSERT INTO users (id, email, password_hash, full_name, phone, role, points, tier)
      VALUES (?, ?, ?, ?, ?, 'customer', 100, 'Member Reguler')
    `).run(id, email.toLowerCase(), passwordHash, fullName, phone || null);

    const userPayload = {
      id,
      email: email.toLowerCase(),
      fullName,
      role: 'customer',
    };

    const token = jwt.sign(userPayload, JWT_SECRET, { expiresIn: '7d' });

    return NextResponse.json(
      {
        success: true,
        message: 'Pendaftaran akun berhasil! Selamat datang di MayurienShop ✨',
        token,
        user: {
          id,
          email: email.toLowerCase(),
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
    console.error('Register error:', error);
    return NextResponse.json({ success: false, message: 'Terjadi kesalahan server saat mendaftar.' }, { status: 500 });
  }
}
