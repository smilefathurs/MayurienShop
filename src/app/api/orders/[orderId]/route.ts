import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    ensureSeeded();
    const { orderId } = await context.params;
    const row = db.prepare('SELECT * FROM orders WHERE order_id = ? OR id = ?').get(orderId, orderId) as any;

    if (!row) {
      return NextResponse.json({ success: false, message: 'Pesanan tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      order: {
        ...row,
        orderId: row.order_id,
        shippingMethodId: row.shipping_method_id,
        shippingCost: row.shipping_cost,
        paymentMethodId: row.payment_method_id,
        voucherCode: row.voucher_code,
        voucherDiscount: row.voucher_discount,
        serviceFee: row.service_fee,
        grandTotal: row.grand_total,
        trackingNumber: row.tracking_number,
        estimatedArrival: row.estimated_arrival,
        customer: JSON.parse(row.customer_info),
        items: JSON.parse(row.items),
      },
    });
  } catch (error) {
    console.error('Get order detail error:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil detail pesanan.' }, { status: 500 });
  }
}
