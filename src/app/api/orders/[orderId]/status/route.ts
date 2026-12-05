import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedProfile } from '@/lib/supabase/server';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const { supabase, user, profile } = await getAuthenticatedProfile(req);
    if (!user || profile?.role !== 'admin') {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Tindakan ini memerlukan hak Admin.' },
        { status: 403 }
      );
    }

    const { orderId } = await context.params;
    const { status } = await req.json();

    const validStatuses = ['pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ success: false, message: 'Status tidak valid.' }, { status: 400 });
    }

    const { error } = await supabase
      .from('orders')
      .update({ status })
      .or(`order_id.eq.${orderId},id.eq.${orderId}`);

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: `Status pesanan berhasil diubah menjadi "${status}".` });
  } catch (error) {
    console.error('Update status error:', error);
    return NextResponse.json({ success: false, message: 'Gagal memperbarui status pesanan.' }, { status: 500 });
  }
}
