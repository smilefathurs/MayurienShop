import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';
import { getAuthUser } from '@/lib/auth';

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
    ensureSeeded();
    const body = await req.json();
    const parsed = orderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, errors: parsed.error.issues }, { status: 400 });
    }

    const { customer, items, shippingMethodId, shippingCost, paymentMethodId, voucherCode } = parsed.data;

    let subtotal = 0;
    const verifiedItems: any[] = [];

    for (const item of items) {
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.productId) as any;
      if (!product) {
        return NextResponse.json(
          { success: false, message: `Produk dengan ID ${item.productId} tidak ditemukan di database.` },
          { status: 400 }
        );
      }

      if (product.stock < item.quantity) {
        return NextResponse.json(
          { success: false, message: `Stok untuk "${product.short_title}" tidak mencukupi (sisa ${product.stock} pcs).` },
          { status: 400 }
        );
      }

      const itemTotal = product.price * item.quantity;
      subtotal += itemTotal;

      verifiedItems.push({
        id: `ord-item-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        productId: product.id,
        slug: product.slug,
        title: product.short_title,
        categoryLabel: product.category_label,
        variantLabel: item.variantLabel,
        layoutLabel: item.layoutLabel,
        price: product.price,
        quantity: item.quantity,
        imageUrl: product.image_url,
      });

      db.prepare('UPDATE products SET stock = stock - ?, sold_count = sold_count + ? WHERE id = ?')
        .run(item.quantity, item.quantity, product.id);
    }

    let voucherDiscount = 0;
    let cleanVoucherCode = '';

    if (voucherCode) {
      const v = db.prepare('SELECT * FROM vouchers WHERE code = ? AND is_active = 1')
        .get(voucherCode.trim().toUpperCase()) as any;

      if (v && (v.min_spend === 0 || subtotal >= v.min_spend)) {
        voucherDiscount = v.discount;
        cleanVoucherCode = v.code;
      }
    }

    const serviceFee = 1000;
    const grandTotal = Math.max(0, subtotal - voucherDiscount + shippingCost + serviceFee);

    const now = new Date();
    const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    const randomSuffix = String(Math.floor(Math.random() * 9000) + 1000);
    const orderId = `#MS-${dateStr}-${randomSuffix}`;
    const id = `ord-${Date.now()}-${randomSuffix}`;

    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const createdAt = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}, ${hours}:${minutes} WIB`;

    const etaDays = shippingMethodId.includes('instant') ? 1 : shippingMethodId.includes('express') ? 2 : 3;
    const eta = new Date(now.getTime() + etaDays * 24 * 60 * 60 * 1000);
    const estimatedArrival = `${days[eta.getDay()]}, ${eta.getDate()} ${months[eta.getMonth()]} ${eta.getFullYear()}`;

    const trackingNumber = `JP${String(Math.floor(Math.random() * 9000000000) + 1000000000)}`;

    const authUser = getAuthUser(req);
    const userId = authUser ? authUser.id : null;

    db.prepare(`
      INSERT INTO orders (
        id, order_id, user_id, customer_info, items, shipping_method_id,
        shipping_cost, payment_method_id, subtotal, voucher_code, voucher_discount,
        service_fee, grand_total, status, tracking_number, estimated_arrival, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?, CURRENT_TIMESTAMP)
    `).run(
      id,
      orderId,
      userId,
      JSON.stringify(customer),
      JSON.stringify(verifiedItems),
      shippingMethodId,
      shippingCost,
      paymentMethodId,
      subtotal,
      cleanVoucherCode,
      voucherDiscount,
      serviceFee,
      grandTotal,
      trackingNumber,
      estimatedArrival
    );

    if (userId) {
      const earnedPoints = Math.floor(subtotal / 1000);
      db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(earnedPoints, userId);
    }

    const orderRecord = {
      orderId,
      createdAt,
      estimatedArrival,
      trackingNumber,
      customer,
      shippingMethodId,
      paymentMethodId,
      items: verifiedItems,
      subtotal,
      voucherCode: cleanVoucherCode,
      voucherDiscount,
      shippingCost,
      serviceFee,
      grandTotal,
      status: 'paid',
    };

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
    ensureSeeded();
    const authUser = getAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Token tidak ditemukan.' }, { status: 401 });
    }

    const isAdmin = authUser.role === 'admin';
    const query = isAdmin
      ? 'SELECT * FROM orders ORDER BY created_at DESC'
      : 'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC';

    const rows = (isAdmin
      ? db.prepare(query).all()
      : db.prepare(query).all(authUser.id)) as any[];

    const orders = rows.map((r) => ({
      ...r,
      orderId: r.order_id,
      shippingMethodId: r.shipping_method_id,
      shippingCost: r.shipping_cost,
      paymentMethodId: r.payment_method_id,
      voucherCode: r.voucher_code,
      voucherDiscount: r.voucher_discount,
      serviceFee: r.service_fee,
      grandTotal: r.grand_total,
      trackingNumber: r.tracking_number,
      estimatedArrival: r.estimated_arrival,
      customer: JSON.parse(r.customer_info),
      items: JSON.parse(r.items),
    }));

    return NextResponse.json({ success: true, orders });
  } catch (error) {
    console.error('Get orders error:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil riwayat pesanan.' }, { status: 500 });
  }
}
