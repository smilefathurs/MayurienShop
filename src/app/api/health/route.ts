import { NextResponse } from 'next/server';
import { ensureSeeded } from '@/lib/seed';

export async function GET() {
  ensureSeeded();
  return NextResponse.json({
    status: 'ok',
    app: 'MayurienShop Next.js API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
}
