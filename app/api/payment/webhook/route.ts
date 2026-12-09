import crypto from 'crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { isRecord, jsonError, readJsonBody } from '@/lib/server/http';

export const runtime = 'nodejs';

const FAILED_STATUSES = new Set(['cancel', 'deny', 'expire', 'failure']);

function verifyMidtransSignature(
  orderId: string,
  statusCode: string,
  grossAmount: string,
  signatureKey: string,
  serverKey: string
): boolean {
  const expected = crypto
    .createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(signatureKey.toLowerCase(), 'utf8');

  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export async function POST(request: NextRequest) {
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) {
    console.error('[payment/webhook] Missing MIDTRANS_SERVER_KEY');
    return jsonError('Server misconfigured', 500);
  }

  const body = await readJsonBody(request);
  if (!isRecord(body)) {
    return jsonError('Invalid payload', 400);
  }

  const orderId = typeof body.order_id === 'string' ? body.order_id : '';
  const statusCode =
    typeof body.status_code === 'string'
      ? body.status_code
      : typeof body.status_code === 'number'
        ? String(body.status_code)
        : '';
  const grossAmount =
    typeof body.gross_amount === 'string'
      ? body.gross_amount
      : typeof body.gross_amount === 'number'
        ? String(body.gross_amount)
        : '';
  const signatureKey =
    typeof body.signature_key === 'string' ? body.signature_key : '';
  const transactionStatus =
    typeof body.transaction_status === 'string' ? body.transaction_status : '';
  const fraudStatus =
    typeof body.fraud_status === 'string' ? body.fraud_status : undefined;

  if (
    !orderId ||
    !statusCode ||
    !grossAmount ||
    !signatureKey ||
    !transactionStatus
  ) {
    return jsonError('Missing required Midtrans fields', 400);
  }

  // 1. Verify SHA-512 signature before touching the database
  if (
    !verifyMidtransSignature(
      orderId,
      statusCode,
      grossAmount,
      signatureKey,
      serverKey
    )
  ) {
    return jsonError('Invalid signature', 403);
  }

  const admin = createAdminClient();

  const isPaid =
    transactionStatus === 'settlement' ||
    (transactionStatus === 'capture' &&
      fraudStatus !== 'challenge' &&
      fraudStatus !== 'deny');

  // 2. Paid: atomic idempotency check (only transitions pending -> paid once)
  if (isPaid) {
    const { data: claimedTx, error: updateError } = await admin
      .from('transactions')
      .update({ status: 'paid' })
      .eq('order_id', orderId)
      .eq('status', 'pending')
      .select('id, user_id, quota_amount')
      .maybeSingle<{ id: string; user_id: string; quota_amount: number }>();

    if (updateError) {
      console.error('[payment/webhook] update transaction failed:', updateError);
      return jsonError('Database error', 500);
    }

    // Already processed or unknown order_id — idempotent 200 OK
    if (!claimedTx) {
      return NextResponse.json({ received: true, idempotent: true });
    }

    // 3. Atomically increment user credits via Postgres RPC
    const { error: creditError } = await admin.rpc('increment_credits', {
      p_user_id: claimedTx.user_id,
      p_amount: claimedTx.quota_amount,
    });

    if (creditError) {
      console.error('[payment/webhook] increment_credits failed:', creditError);
      // Roll back status to pending so Midtrans retry can process it safely
      await admin
        .from('transactions')
        .update({ status: 'pending' })
        .eq('id', claimedTx.id);
      return jsonError('Failed to credit user', 500);
    }

    return NextResponse.json({ received: true, credited: claimedTx.quota_amount });
  }

  // 4. Failed / Cancelled / Expired
  if (FAILED_STATUSES.has(transactionStatus)) {
    const { error: failError } = await admin
      .from('transactions')
      .update({ status: 'failed' })
      .eq('order_id', orderId)
      .eq('status', 'pending');

    if (failError) {
      console.error('[payment/webhook] mark failed error:', failError);
      return jsonError('Database error', 500);
    }
  }

  return NextResponse.json({ received: true });
}
