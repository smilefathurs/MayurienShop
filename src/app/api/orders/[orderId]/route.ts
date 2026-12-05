import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedProfile } from '@/lib/supabase/server';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const { supabase, user } = await getAuthenticatedProfile(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Silakan login.' }, { status: 401 });
    }

    const { orderId } = await context.params;
    const { data: row, error } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .or(`order_id.eq.${orderId},id.eq.${orderId}`)
      .single();

    if (error || !row) {
      return NextResponse.json({ success: false, message: 'Pesanan tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      order: {
        id: row.id,
        orderId: row.order_id,
        createdAt: row.created_at,
        estimatedArrival: row.estimated_arrival,
        trackingNumber: row.tracking_number,
        customer: row.customer_info,
        shippingMethodId: row.shipping_method_id,
        shippingCost: row.shipping_cost,
        paymentMethodId: row.payment_method_id,
        subtotal: row.subtotal,
        voucherCode: row.voucher_code || '',
        voucherDiscount: row.voucher_discount,
        serviceFee: row.service_fee,
        grandTotal: row.grand_total,
        status: row.status,
        items: (row.order_items || []).map((it: any) => ({
          id: it.id,
          productId: it.product_id,
          slug: it.slug,
          title: it.title,
          categoryLabel: it.category_label,
          variantLabel: it.variant_label,
          layoutLabel: it.layout_label,
          price: it.unit_price,
          quantity: it.quantity,
          imageUrl: it.image_url,
        })),
      },
    });
  } catch (error) {
    console.error('Get order detail error:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil detail pesanan.' }, { status: 500 });
  }
}
