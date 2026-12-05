import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';
import { getAuthUser } from '@/lib/auth';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    ensureSeeded();
    const user = getAuthUser(req);
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Tindakan ini memerlukan hak Admin.' }, { status: 403 });
    }

    const { orderId } = await context.params;
    const { status } = await req.json();

    const validStatuses = ['pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ success: false, message: 'Status tidak valid.' }, { status: 400 });
    }

    db.prepare('UPDATE orders SET status = ? WHERE order_id = ? OR id = ?').run(status, orderId, orderId);

    return NextResponse.json({ success: true, message: `Status pesanan berhasil diubah menjadi "${status}".` });
  } catch (error) {
    console.error('Update status error:', error);
    return NextResponse.json({ success: false, message: 'Gagal memperbarui status pesanan.' }, { status: 500 });
  }
}
