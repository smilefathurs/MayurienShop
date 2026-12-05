import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedProfile } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  try {
    const { supabase, user, profile } = await getAuthenticatedProfile(req);
    if (!user) {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Silakan login terlebih dahulu.' },
        { status: 401 }
      );
    }

    const isAdmin = profile?.role === 'admin';

    let ordersQuery = supabase
      .from('orders')
      .select('*, order_items(*)')
      .order('created_at', { ascending: false });

    if (!isAdmin) {
      ordersQuery = ordersQuery.eq('user_id', user.id);
    }

    const { data: orders } = await ordersQuery;

    const parsedOrders = (orders || []).map((o: any) => ({
      id: o.id,
      orderId: o.order_id,
      createdAt: o.created_at,
      estimatedArrival: o.estimated_arrival,
      trackingNumber: o.tracking_number,
      customer: o.customer_info,
      shippingMethodId: o.shipping_method_id,
      shippingCost: o.shipping_cost,
      paymentMethodId: o.payment_method_id,
      subtotal: o.subtotal,
      voucherCode: o.voucher_code || '',
      voucherDiscount: o.voucher_discount,
      serviceFee: o.service_fee,
      grandTotal: o.grand_total,
      status: o.status,
      items: (o.order_items || []).map((it: any) => ({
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
    }));

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: profile?.email || user.email || '',
        fullName:
          profile?.full_name ||
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          'Member Mayurien',
        phone: profile?.phone || '',
        role: profile?.role || 'customer',
        points: profile?.points ?? 100,
        tier: profile?.tier || 'Member Reguler',
        createdAt: profile?.created_at || user.created_at,
      },
      orders: parsedOrders,
    });
  } catch (error) {
    console.error('Get profile error:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil data profil.' },
      { status: 500 }
    );
  }
}
