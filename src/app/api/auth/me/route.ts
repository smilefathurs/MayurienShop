import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';
import { getAuthUser } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    ensureSeeded();
    const authUser = getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Token tidak ditemukan atau tidak valid.' }, { status: 401 });
    }

    const user = db.prepare('SELECT id, email, full_name, phone, role, points, tier, created_at FROM users WHERE id = ?').get(authUser.id) as any;
    if (!user) {
      return NextResponse.json({ success: false, message: 'User tidak ditemukan.' }, { status: 404 });
    }

    const orders = db.prepare(`
      SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC
    `).all(authUser.id) as any[];

    const parsedOrders = orders.map((o) => ({
      ...o,
      orderId: o.order_id,
      shippingMethodId: o.shipping_method_id,
      shippingCost: o.shipping_cost,
      paymentMethodId: o.payment_method_id,
      voucherCode: o.voucher_code,
      voucherDiscount: o.voucher_discount,
      serviceFee: o.service_fee,
      grandTotal: o.grand_total,
      trackingNumber: o.tracking_number,
      estimatedArrival: o.estimated_arrival,
      customer: JSON.parse(o.customer_info),
      items: JSON.parse(o.items),
    }));

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        phone: user.phone || '',
        role: user.role,
        points: user.points,
        tier: user.tier,
        createdAt: user.created_at,
      },
      orders: parsedOrders,
    });
  } catch (error) {
    console.error('Get profile error:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil data profil.' }, { status: 500 });
  }
}
