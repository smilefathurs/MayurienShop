import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient, getAuthenticatedProfile } from '@/lib/supabase/server';

const orderSchema = z.object({
  customer: z.object({
    fullName: z.string().min(2, 'Nama penerima wajib diisi'),
    email: z.string().email('Format email tidak valid'),
    phone: z.string().min(8, 'Nomor telepon tidak valid'),
    address: z.string().min(5, 'Alamat lengkap wajib diisi'),
    province: z.string().default('DKI Jakarta'),
    city: z.string().default('Jakarta Barat'),
    district: z.string().default('Kebon Jeruk'),
    postalCode: z.string().default('11530'),
    courierNote: z.string().optional().default(''),
  }),
  items: z.array(
    z.object({
      productId: z.string(),
      quantity: z.number().int().positive('Jumlah harus minimal 1'),
      variantLabel: z.string().optional().default('Standard'),
      layoutLabel: z.string().optional(),
    })
  ).min(1, 'Pesanan harus berisi minimal 1 item'),
  shippingMethodId: z.string().default('jnt-regular'),
  shippingCost: z.number().nonnegative().default(12000),
  paymentMethodId: z.string().default('qris'),
  voucherCode: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = orderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || 'Data pesanan tidak valid', errors: parsed.error.issues },
        { status: 400 }
      );
    }

    const { customer, items, shippingMethodId, shippingCost, paymentMethodId, voucherCode } = parsed.data;
    const supabase = await createServerSupabaseClient(req);

    const { data: orderRecord, error } = await supabase.rpc('create_order_secure', {
      p_customer_info: customer,
      p_items: items,
      p_shipping_method_id: shippingMethodId,
      p_shipping_cost: shippingCost,
      p_payment_method_id: paymentMethodId,
      p_voucher_code: voucherCode || null,
    });

    if (error) {
      return NextResponse.json(
        { success: false, message: error.message || 'Gagal memproses pesanan di Supabase.' },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Pesanan berhasil dibuat & diproses secara aman! 🎉',
        order: orderRecord,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create order error:', error);
    return NextResponse.json({ success: false, message: 'Gagal memproses pesanan di server.' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const { supabase, user, profile } = await getAuthenticatedProfile(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Token tidak ditemukan.' }, { status: 401 });
    }

    const isAdmin = profile?.role === 'admin';
    let query = supabase
      .from('orders')
      .select('*, order_items(*)')
      .order('created_at', { ascending: false });

    if (!isAdmin) {
      query = query.eq('user_id', user.id);
    }

    const { data: rows, error } = await query;
    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    const orders = (rows || []).map((r: any) => ({
      id: r.id,
      orderId: r.order_id,
      createdAt: r.created_at,
      estimatedArrival: r.estimated_arrival,
      trackingNumber: r.tracking_number,
      customer: r.customer_info,
      shippingMethodId: r.shipping_method_id,
      shippingCost: r.shipping_cost,
      paymentMethodId: r.payment_method_id,
      subtotal: r.subtotal,
      voucherCode: r.voucher_code || '',
      voucherDiscount: r.voucher_discount,
      serviceFee: r.service_fee,
      grandTotal: r.grand_total,
      status: r.status,
      items: (r.order_items || []).map((it: any) => ({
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

    return NextResponse.json({ success: true, orders });
  } catch (error) {
    console.error('Get orders error:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil riwayat pesanan.' }, { status: 500 });
  }
}
