import { OrderRecord } from '@/context/ShopContext';
import { Product, PRODUCTS } from '@/data/products';

const DUMMY_CUSTOMERS = [
  {
    fullName: 'Nadia Putri',
    email: 'nadia.putri@gmail.com',
    phone: '081234567801',
    city: 'Jakarta Selatan',
    province: 'DKI Jakarta',
    district: 'Kebayoran Baru',
    postalCode: '12180',
  },
  {
    fullName: 'Siti Aisyah',
    email: 'siti.aisyah@gmail.com',
    phone: '081345678902',
    city: 'Bandung',
    province: 'Jawa Barat',
    district: 'Coblong',
    postalCode: '40132',
  },
  {
    fullName: 'Budi Santoso',
    email: 'budi.santoso@gmail.com',
    phone: '081567890103',
    city: 'Surabaya',
    province: 'Jawa Timur',
    district: 'Gubeng',
    postalCode: '60281',
  },
  {
    fullName: 'Dewi Lestari',
    email: 'dewi.lestari@gmail.com',
    phone: '081789012304',
    city: 'Yogyakarta',
    province: 'DI Yogyakarta',
    district: 'Depok',
    postalCode: '55281',
  },
  {
    fullName: 'Raka Pratama',
    email: 'raka.pratama@gmail.com',
    phone: '081901234505',
    city: 'Tangerang Selatan',
    province: 'Banten',
    district: 'Serpong',
    postalCode: '15310',
  },
  {
    fullName: 'Clarine Wijaya',
    email: 'clarine.wijaya@gmail.com',
    phone: '081298765406',
    city: 'Medan',
    province: 'Sumatera Utara',
    district: 'Medan Baru',
    postalCode: '20153',
  },
];

// Days ago from today (spanning 3 months / 90 days), with deterministic specs
const ORDER_TEMPLATES: {
  daysAgo: number;
  custIdx: number;
  shipId: string;
  payId: string;
  status: string;
  voucherCode: string;
  voucherDiscount: number;
  itemIndices: [number, number][]; // [productIndex, qty]
}[] = [
  { daysAgo: 0, custIdx: 0, shipId: 'gosend-instant', payId: 'qris', status: 'paid', voucherCode: 'GEMAS', voucherDiscount: 15000, itemIndices: [[0, 2], [2, 1]] },
  { daysAgo: 0, custIdx: 1, shipId: 'jnt-regular', payId: 'va', status: 'packed', voucherCode: '', voucherDiscount: 0, itemIndices: [[1, 3], [4, 1]] },
  { daysAgo: 1, custIdx: 2, shipId: 'sicepat-best', payId: 'qris', status: 'shipped', voucherCode: 'BARU15', voucherDiscount: 15000, itemIndices: [[3, 2], [5, 2]] },
  { daysAgo: 2, custIdx: 0, shipId: 'jnt-regular', payId: 'qris', status: 'completed', voucherCode: '', voucherDiscount: 0, itemIndices: [[6, 2], [7, 1]] },
  { daysAgo: 3, custIdx: 3, shipId: 'sicepat-best', payId: 'card', status: 'completed', voucherCode: 'GEMAS', voucherDiscount: 20000, itemIndices: [[0, 3], [8, 2]] },
  { daysAgo: 4, custIdx: 4, shipId: 'jnt-regular', payId: 'qris', status: 'cancelled', voucherCode: '', voucherDiscount: 0, itemIndices: [[2, 1]] },
  { daysAgo: 5, custIdx: 1, shipId: 'jnt-regular', payId: 'va', status: 'completed', voucherCode: 'WEEKEND10', voucherDiscount: 10000, itemIndices: [[9, 2], [1, 2]] },
  { daysAgo: 6, custIdx: 5, shipId: 'gosend-instant', payId: 'qris', status: 'completed', voucherCode: '', voucherDiscount: 0, itemIndices: [[4, 2], [10, 1]] },
  { daysAgo: 8, custIdx: 0, shipId: 'sicepat-best', payId: 'qris', status: 'completed', voucherCode: 'GEMAS', voucherDiscount: 15000, itemIndices: [[0, 2], [5, 3]] },
  { daysAgo: 10, custIdx: 2, shipId: 'jnt-regular', payId: 'va', status: 'completed', voucherCode: '', voucherDiscount: 0, itemIndices: [[7, 2], [11, 1]] },
  { daysAgo: 12, custIdx: 3, shipId: 'jnt-regular', payId: 'qris', status: 'completed', voucherCode: 'BARU15', voucherDiscount: 15000, itemIndices: [[3, 3], [6, 1]] },
  { daysAgo: 14, custIdx: 1, shipId: 'sicepat-best', payId: 'card', status: 'completed', voucherCode: '', voucherDiscount: 0, itemIndices: [[2, 2], [8, 2]] },
  { daysAgo: 17, custIdx: 4, shipId: 'jnt-regular', payId: 'qris', status: 'completed', voucherCode: 'WEEKEND10', voucherDiscount: 10000, itemIndices: [[1, 4], [9, 1]] },
  { daysAgo: 20, custIdx: 0, shipId: 'gosend-instant', payId: 'qris', status: 'completed', voucherCode: 'GEMAS', voucherDiscount: 20000, itemIndices: [[0, 2], [4, 2], [10, 1]] },
  { daysAgo: 23, custIdx: 5, shipId: 'jnt-regular', payId: 'va', status: 'cancelled', voucherCode: '', voucherDiscount: 0, itemIndices: [[5, 1]] },
  { daysAgo: 26, custIdx: 2, shipId: 'sicepat-best', payId: 'qris', status: 'completed', voucherCode: '', voucherDiscount: 0, itemIndices: [[6, 3], [11, 2]] },
  { daysAgo: 29, custIdx: 3, shipId: 'jnt-regular', payId: 'qris', status: 'completed', voucherCode: 'BARU15', voucherDiscount: 15000, itemIndices: [[0, 1], [3, 2], [7, 2]] },
  { daysAgo: 35, custIdx: 1, shipId: 'jnt-regular', payId: 'va', status: 'completed', voucherCode: '', voucherDiscount: 0, itemIndices: [[1, 3], [8, 1]] },
  { daysAgo: 42, custIdx: 0, shipId: 'sicepat-best', payId: 'card', status: 'completed', voucherCode: 'GEMAS', voucherDiscount: 15000, itemIndices: [[0, 2], [2, 2], [5, 1]] },
  { daysAgo: 48, custIdx: 4, shipId: 'jnt-regular', payId: 'qris', status: 'completed', voucherCode: '', voucherDiscount: 0, itemIndices: [[4, 3], [9, 2]] },
  { daysAgo: 55, custIdx: 2, shipId: 'jnt-regular', payId: 'va', status: 'completed', voucherCode: 'WEEKEND10', voucherDiscount: 10000, itemIndices: [[6, 2], [10, 2]] },
  { daysAgo: 62, custIdx: 5, shipId: 'sicepat-best', payId: 'qris', status: 'completed', voucherCode: '', voucherDiscount: 0, itemIndices: [[3, 2], [7, 3]] },
  { daysAgo: 70, custIdx: 3, shipId: 'jnt-regular', payId: 'qris', status: 'completed', voucherCode: 'GEMAS', voucherDiscount: 15000, itemIndices: [[0, 3], [1, 2]] },
  { daysAgo: 78, custIdx: 1, shipId: 'gosend-instant', payId: 'qris', status: 'completed', voucherCode: '', voucherDiscount: 0, itemIndices: [[5, 3], [11, 1]] },
  { daysAgo: 85, custIdx: 0, shipId: 'jnt-regular', payId: 'va', status: 'completed', voucherCode: 'BARU15', voucherDiscount: 15000, itemIndices: [[2, 3], [8, 2]] },
];

export function generateDummyReportOrders(catalogProducts: Product[]): OrderRecord[] {
  const pool =
    catalogProducts.length > 0
      ? catalogProducts.filter((p) => (p.status || 'published') === 'published')
      : PRODUCTS;
  const safePool = pool.length > 0 ? pool : PRODUCTS;
  const now = Date.now();

  return ORDER_TEMPLATES.map((tpl, idx) => {
    const cust = DUMMY_CUSTOMERS[tpl.custIdx % DUMMY_CUSTOMERS.length];
    const createdDate = new Date(
      now - tpl.daysAgo * 24 * 60 * 60 * 1000 - (idx % 7) * 3600 * 1000
    );
    const arrivalDate = new Date(createdDate.getTime() + 2 * 24 * 60 * 60 * 1000);

    const items = tpl.itemIndices.map(([pIdx, qty], itemI) => {
      const prod = safePool[pIdx % safePool.length];
      return {
        id: `demo-item-${idx}-${itemI}`,
        productId: prod.id,
        slug: prod.slug,
        title: prod.title,
        categoryLabel: prod.categoryLabel,
        variantLabel: prod.colorVariants?.[0]?.label || 'Standard',
        layoutLabel: prod.layoutVariants?.[0],
        price: prod.price,
        quantity: qty,
        imageUrl: prod.imageUrl,
      };
    });

    const subtotal = items.reduce((s, it) => s + it.price * it.quantity, 0);
    const shippingCost =
      tpl.shipId === 'gosend-instant'
        ? 25000
        : tpl.shipId === 'sicepat-best'
        ? 18000
        : 12000;
    const serviceFee = 2000;
    const discount = Math.min(subtotal, tpl.voucherDiscount);
    const grandTotal = Math.max(0, subtotal - discount + shippingCost + serviceFee);

    return {
      orderId: `MYR-DEMO-${String(1025 - idx).padStart(4, '0')}`,
      createdAt: createdDate.toISOString(),
      estimatedArrival: arrivalDate.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      trackingNumber: `MYRTRK${880100 + idx}`,
      customer: {
        ...cust,
        address: `Jl. Kemang Pastel No. ${12 + idx}`,
        courierNote: 'Tolong bungkus bubble wrap ya kak',
      },
      shippingMethodId: tpl.shipId,
      paymentMethodId: tpl.payId,
      items,
      subtotal,
      voucherCode: discount > 0 ? tpl.voucherCode : '',
      voucherDiscount: discount,
      shippingCost,
      serviceFee,
      grandTotal,
      status: tpl.status,
    };
  });
}
