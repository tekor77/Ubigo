import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());

// Helper membersihkan nilai env var dari spasi, newline, tanda kutip, atau prefix nama variabel
function cleanEnvValue(val?: string, varName?: string): string {
  if (!val) return '';
  let cleaned = val.trim().replace(/^["']|["']$/g, '').trim();
  if (varName && cleaned.startsWith(`${varName}=`)) {
    cleaned = cleaned.slice(varName.length + 1).trim().replace(/^["']|["']$/g, '').trim();
  }
  return cleaned;
}

function classifyMidtransKey(key: string): 'empty' | 'placeholder' | 'SB-Mid-server' | 'Mid-server' | 'client-key' | 'other' {
  if (!key) return 'empty';
  if (key.includes('demo-key') || key.includes('YOUR_MIDTRANS') || key.includes('MY_MIDTRANS') || key.includes('xxxx')) {
    return 'placeholder';
  }
  if (key.startsWith('SB-Mid-server-')) return 'SB-Mid-server';
  if (key.startsWith('Mid-server-')) return 'Mid-server';
  if (key.startsWith('Mid-client-') || key.startsWith('SB-Mid-client-')) return 'client-key';
  return 'other';
}

// In-memory store untuk status transaksi Midtrans
interface MidtransTx {
  orderId: string;
  grossAmount: number;
  customerName?: string;
  customerPhone?: string;
  paymentMethod?: string;
  selectedVaBank?: string;
  status: 'pending' | 'settlement' | 'expire' | 'cancel';
  updatedAt: number;
  snapToken?: string;
  qrCodeUrl?: string;
  qrString?: string;
  expiryTime?: string;
  isProduction?: boolean;
}

const transactionsDb = new Map<string, MidtransTx>();

// Kode Pembayaran Kasir 4-Digit Acak untuk Verifikasi Pembayaran Tunai
let cashierPaymentCode = String(Math.floor(1000 + Math.random() * 9000));

app.get('/api/cashier-code', (_req, res) => {
  return res.json({ code: cashierPaymentCode });
});

app.post('/api/cashier-code/regenerate', (_req, res) => {
  cashierPaymentCode = String(Math.floor(1000 + Math.random() * 9000));
  return res.json({ code: cashierPaymentCode });
});

app.post('/api/cashier-code/verify', (req, res) => {
  const input = String(req.body?.code ?? '').trim();
  const valid = /^\d{4}$/.test(input) && input === cashierPaymentCode;
  return res.json({ valid });
});

// Endpoint: Konfigurasi Client Midtrans
app.get('/api/midtrans/config', (_req, res) => {
  const isProduction = cleanEnvValue(process.env.MIDTRANS_IS_PRODUCTION, 'MIDTRANS_IS_PRODUCTION').toLowerCase() === 'true';
  const merchantId = cleanEnvValue(process.env.MIDTRANS_MERCHANT_ID, 'MIDTRANS_MERCHANT_ID') || 'M924208070';
  const clientKey = cleanEnvValue(process.env.MIDTRANS_CLIENT_KEY, 'MIDTRANS_CLIENT_KEY') || 'Mid-client-eUaWLDfZ6x3aU2sJ';
  const serverKey = cleanEnvValue(process.env.MIDTRANS_SERVER_KEY, 'MIDTRANS_SERVER_KEY');

  res.json({
    merchantId,
    clientKey,
    isProduction,
    snapJsUrl: isProduction
      ? 'https://app.midtrans.com/snap/snap.js'
      : 'https://app.sandbox.midtrans.com/snap/snap.js',
  });
});

// Endpoint: POST /api/midtrans/create-transaction
app.post('/api/midtrans/create-transaction', async (req, res) => {
  try {
    const {
      orderId,
      totalAmount,
      customerName,
      customerPhone,
      items,
      paymentMethod,
      selectedVaBank,
    } = req.body;

    if (!orderId || !totalAmount) {
      return res.status(400).json({ error: 'orderId dan totalAmount wajib disertakan' });
    }

    const serverKey = cleanEnvValue(process.env.MIDTRANS_SERVER_KEY, 'MIDTRANS_SERVER_KEY');
    const serverKeyFormat = classifyMidtransKey(serverKey);
    const isProduction = cleanEnvValue(process.env.MIDTRANS_IS_PRODUCTION, 'MIDTRANS_IS_PRODUCTION').toLowerCase() === 'true';
    const coreBaseUrl = isProduction ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
    const snapBaseUrl = isProduction ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com';

    if (serverKeyFormat === 'empty' || serverKeyFormat === 'placeholder') {
      return res.status(503).json({
        status: 'error',
        error: 'MIDTRANS_SERVER_KEY belum dikonfigurasi. Silakan isi MIDTRANS_SERVER_KEY Sandbox Anda di environment variable.',
      });
    }

    if (serverKeyFormat === 'client-key') {
      return res.status(400).json({
        status: 'error',
        error: 'Nilai MIDTRANS_SERVER_KEY saat ini terdeteksi sebagai Client Key (Mid-client-...), bukan Server Key. Silakan salin kunci dari kolom Server Key (Mid-server-... / SB-Mid-server-...) di Dashboard Midtrans Sandbox.',
      });
    }

    const grossAmount = Math.max(1, Math.round(Number(totalAmount)));

    // Susun item_details yang presisi sesuai aturan Midtrans:
    // sum(item.price * item.quantity) WAJIB sama persis dengan gross_amount
    let itemDetails: Array<{ id: string; price: number; quantity: number; name: string }> = [];

    if (Array.isArray(items) && items.length > 0) {
      const parsedItems = items.map((it, i) => {
        const qty = Math.max(1, Math.round(Number(it.quantity) || 1));
        let unitPrice: number;
        if (typeof it.finalUnitPrice === 'number') {
          unitPrice = Math.round(it.finalUnitPrice);
        } else if (typeof it.subtotal === 'number') {
          unitPrice = Math.round(it.subtotal / qty);
        } else if (typeof it.unitBasePrice === 'number') {
          unitPrice = Math.round(it.unitBasePrice + (it.toppingsPrice || 0));
        } else {
          unitPrice = 0;
        }

        const rawName = String(it.menuName || `Pesanan Cup ${i + 1}`).trim();
        const itemName = (it.sizeLabel ? `${rawName} (${it.sizeLabel})` : rawName).slice(0, 50) || 'UBIGO Cup';
        const itemId = String(it.cartId || `item-${i + 1}`).replace(/[^a-zA-Z0-9-_]/g, '').slice(0, 50) || `item-${i + 1}`;

        return { id: itemId, price: unitPrice, quantity: qty, name: itemName };
      });

      const totalQty = parsedItems.reduce((acc, it) => acc + it.quantity, 0);
      const originalItemsSum = parsedItems.reduce((acc, it) => acc + it.price * it.quantity, 0);
      const diff = grossAmount - originalItemsSum;

      if (diff === 0) {
        itemDetails = parsedItems;
      } else if (diff > 0) {
        itemDetails = [
          ...parsedItems,
          {
            id: 'shipping-service-fee',
            price: diff,
            quantity: 1,
            name: 'Ongkos Kirim / Layanan',
          },
        ];
      } else {
        const discountAmount = Math.abs(diff);

        if (totalQty > 0 && discountAmount % totalQty === 0) {
          const discountPerCup = discountAmount / totalQty;
          const canDistribute = parsedItems.every((it) => it.price - discountPerCup > 0);

          if (canDistribute) {
            itemDetails = parsedItems.map((it) => ({
              ...it,
              price: it.price - discountPerCup,
            }));
          } else {
            itemDetails = [
              {
                id: `ubigo-${String(orderId).replace(/[^a-zA-Z0-9-_]/g, '').slice(-15)}`,
                price: grossAmount,
                quantity: 1,
                name: 'Total Pesanan UBIGO (Bersih)',
              },
            ];
          }
        } else {
          itemDetails = [
            {
              id: `ubigo-${String(orderId).replace(/[^a-zA-Z0-9-_]/g, '').slice(-15)}`,
              price: grossAmount,
              quantity: 1,
              name: 'Total Pesanan UBIGO (Bersih)',
            },
          ];
        }
      }

      const verifiedSum = itemDetails.reduce((acc, it) => acc + it.price * it.quantity, 0);
      if (verifiedSum !== grossAmount || itemDetails.some((it) => it.price <= 0)) {
        itemDetails = [
          {
            id: `ubigo-${String(orderId).replace(/[^a-zA-Z0-9-_]/g, '').slice(-15)}`,
            price: grossAmount,
            quantity: 1,
            name: 'Total Pesanan UBIGO (Bersih)',
          },
        ];
      }
    } else {
      itemDetails = [
        {
          id: `order-${String(orderId).replace(/[^a-zA-Z0-9-_]/g, '').slice(-15)}`,
          price: grossAmount,
          quantity: 1,
          name: 'Pesanan UBIGO',
        },
      ];
    }

    const authHeader = `Basic ${Buffer.from(`${serverKey}:`).toString('base64')}`;
    const customerDetails = {
      first_name: (customerName || 'Pelanggan UBIGO').slice(0, 50),
      phone: (customerPhone || '08895019900').slice(0, 19),
    };

    // =========================================================================
    // 1. JALUR QRIS DINAMIS ASLI MIDTRANS (CORE API /v2/charge)
    // Menghasilkan QR Code dinamis resmi dari Midtrans yang dapat langsung
    // dibayar / dikonfirmasi via Midtrans Payment Simulator atau e-wallet.
    // =========================================================================
    if (paymentMethod === 'QRIS') {
      const tryCoreQrisCharge = async (baseUrl: string, acquirer?: string, includeItems = true) => {
        const payload: Record<string, any> = {
          payment_type: 'qris',
          transaction_details: {
            order_id: String(orderId),
            gross_amount: grossAmount,
          },
          customer_details: customerDetails,
          custom_expiry: {
            expiry_duration: 60,
            unit: 'minute',
          },
        };
        if (includeItems) {
          payload.item_details = itemDetails;
        }
        if (acquirer) {
          payload.qris = { acquirer };
        }

        const resp = await fetch(`${baseUrl}/v2/charge`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: authHeader,
          },
          body: JSON.stringify(payload),
        });
        const text = await resp.text();
        let data: any = {};
        try {
          data = JSON.parse(text);
        } catch {
          data = { status_message: text };
        }
        return { ok: resp.ok, httpStatus: resp.status, data };
      };

      let effectiveCoreBase = coreBaseUrl;
      let effectiveIsProd = isProduction;
      let chargeResult = await tryCoreQrisCharge(effectiveCoreBase, 'gopay', true);

      // Jika Sandbox return 401 dan key ternyata key production, cek endpoint production
      if (chargeResult.httpStatus === 401 && !isProduction && serverKey.startsWith('Mid-server-')) {
        effectiveCoreBase = 'https://api.midtrans.com';
        effectiveIsProd = true;
        chargeResult = await tryCoreQrisCharge(effectiveCoreBase, 'gopay', true);
      }

      // Jika acquirer gopay tidak aktif di akun merchant, coba tanpa acquirer spesifik (default Midtrans)
      if (!chargeResult.ok || !Array.isArray(chargeResult.data?.actions)) {
        const statusCodeStr = String(chargeResult.data?.status_code || '');
        if (statusCodeStr !== '201' && chargeResult.httpStatus !== 401) {
          const retryDefault = await tryCoreQrisCharge(effectiveCoreBase, undefined, true);
          if (retryDefault.ok && Array.isArray(retryDefault.data?.actions)) {
            chargeResult = retryDefault;
          } else {
            const retryAirpay = await tryCoreQrisCharge(effectiveCoreBase, 'airpay shopee', true);
            if (retryAirpay.ok && Array.isArray(retryAirpay.data?.actions)) {
              chargeResult = retryAirpay;
            }
          }
        }
      }

      const actions: Array<{ name: string; url: string }> = Array.isArray(chargeResult.data?.actions)
        ? chargeResult.data.actions
        : [];
      const qrAction =
        actions.find((a) => a.name === 'generate-qr-code') ||
        actions.find((a) => a.name === 'generate-qr-code-v2');
      const qrCodeUrl = qrAction?.url || '';
      const qrString = chargeResult.data?.qr_string || '';

      if (qrCodeUrl || qrString) {
        transactionsDb.set(String(orderId), {
          orderId: String(orderId),
          grossAmount,
          customerName,
          customerPhone,
          paymentMethod,
          status: 'pending',
          updatedAt: Date.now(),
          qrCodeUrl,
          qrString,
          expiryTime: chargeResult.data?.expiry_time,
          isProduction: effectiveIsProd,
        });

        console.log(`[Midtrans Core QRIS] QRIS dinamis berhasil dibuat untuk #${orderId}`);
        return res.status(200).json({
          status: 'success',
          mode: 'core_qris',
          orderId,
          grossAmount,
          qrCodeUrl,
          qrString,
          expiryTime: chargeResult.data?.expiry_time || null,
          transactionId: chargeResult.data?.transaction_id || null,
          isProduction: effectiveIsProd,
          isSimulation: false,
        });
      }

      console.warn(
        '[Midtrans Core QRIS] Gagal membuat Core QRIS, mencoba Midtrans Snap:',
        chargeResult.httpStatus,
        chargeResult.data?.status_message || chargeResult.data?.error_messages
      );
    }

    // =========================================================================
    // 2. JALUR MIDTRANS SNAP (/snap/v1/transactions) — VA & Fallback QRIS Snap
    // =========================================================================
    const snapPayload: Record<string, any> = {
      transaction_details: {
        order_id: String(orderId),
        gross_amount: grossAmount,
      },
      customer_details: customerDetails,
      item_details: itemDetails,
      expiry: {
        duration: 60,
        unit: 'minute',
      },
    };

    if (paymentMethod === 'Virtual Account') {
      const bank = String(selectedVaBank || '').toLowerCase();
      if (bank === 'bca') snapPayload.enabled_payments = ['bca_va'];
      else if (bank === 'mandiri') snapPayload.enabled_payments = ['echannel'];
      else if (bank === 'bni') snapPayload.enabled_payments = ['bni_va'];
      else if (bank === 'bri') snapPayload.enabled_payments = ['bri_va'];
      else snapPayload.enabled_payments = ['bca_va', 'echannel', 'bni_va', 'bri_va'];
    } else if (paymentMethod === 'QRIS') {
      // Gunakan kode channel Snap resmi Midtrans untuk QRIS
      snapPayload.enabled_payments = ['other_qris', 'gopay', 'shopeepay'];
    }

    let effectiveSnapUrl = `${snapBaseUrl}/snap/v1/transactions`;
    let effectiveIsProd = isProduction;

    let response = await fetch(effectiveSnapUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify(snapPayload),
    });

    if (response.status === 401 && !isProduction && serverKey.startsWith('Mid-server-')) {
      effectiveSnapUrl = 'https://app.midtrans.com/snap/v1/transactions';
      effectiveIsProd = true;
      response = await fetch(effectiveSnapUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: authHeader,
        },
        body: JSON.stringify(snapPayload),
      });
    }

    // Jika Snap 400 (misal channel tertentu belum aktif atau item_details bermasalah), retry payload bersih
    if (!response.ok && response.status === 400) {
      const errBody = await response.text();
      console.warn('[Midtrans Snap] Respon 400, mencoba retry payload bersih:', errBody);
      const fallbackPayload: Record<string, any> = {
        transaction_details: snapPayload.transaction_details,
        customer_details: snapPayload.customer_details,
      };
      if (!errBody.includes('item_details') && !errBody.includes('gross_amount')) {
        fallbackPayload.item_details = itemDetails;
      }

      const retryResponse = await fetch(effectiveSnapUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: authHeader,
        },
        body: JSON.stringify(fallbackPayload),
      });

      if (retryResponse.ok) {
        response = retryResponse;
      } else {
        const retryErr = await retryResponse.text();
        console.warn('[Midtrans Snap] Retry gagal:', retryResponse.status, retryErr);
        return res.status(retryResponse.status).json({
          status: 'error',
          error: `Midtrans menolak transaksi (${retryResponse.status}). Periksa aktivasi channel pembayaran dan Server Key Midtrans Anda.`,
          detail: retryErr,
        });
      }
    }

    if (!response.ok) {
      const errText = await response.text();
      console.warn('[Midtrans API] Gagal respon Midtrans:', response.status, errText);
      const hint =
        response.status === 401
          ? serverKeyFormat === 'other'
            ? 'MIDTRANS_SERVER_KEY tidak dikenali Midtrans (401 Unauthorized) karena nilainya tidak diawali Mid-server- atau SB-Mid-server-. Pastikan Anda mengisi kolom Server Key (bukan Merchant ID / Signature Secret Key) dari Dashboard Midtrans Sandbox → Settings → Access Keys.'
            : 'Server Key Midtrans ditolak (401 Unauthorized). Pastikan MIDTRANS_SERVER_KEY disalin persis dari Settings → Access Keys (tab Payment, bagian Server Key) pada mode Sandbox Midtrans.'
          : `Gagal menghubungi Midtrans (HTTP ${response.status}).`;
      return res.status(response.status).json({
        status: 'error',
        error: hint,
        detail: errText,
      });
    }

    const data = (await response.json()) as { token: string; redirect_url: string };
    const snapToken = data.token;
    const redirectUrl = data.redirect_url;
    console.log('[Midtrans Snap] Berhasil mendapatkan Snap Token:', snapToken);

    transactionsDb.set(String(orderId), {
      orderId: String(orderId),
      grossAmount,
      customerName,
      customerPhone,
      paymentMethod,
      selectedVaBank,
      status: 'pending',
      updatedAt: Date.now(),
      snapToken,
      isProduction: effectiveIsProd,
    });

    return res.status(200).json({
      status: 'success',
      mode: 'snap',
      token: snapToken,
      redirect_url: redirectUrl,
      orderId,
      isProduction: effectiveIsProd,
      isSimulation: false,
    });
  } catch (error: any) {
    console.error('[Midtrans create-transaction error]:', error);
    return res.status(500).json({
      status: 'error',
      error: error?.message || 'Gagal menghubungi server Midtrans',
    });
  }
});

// Helper: Cek status transaksi langsung ke API Status Midtrans (/v2/{order_id}/status)
async function fetchMidtransLiveStatus(
  orderId: string,
  preferProd?: boolean
): Promise<'pending' | 'settlement' | 'expire' | 'cancel' | null> {
  const serverKey = cleanEnvValue(process.env.MIDTRANS_SERVER_KEY, 'MIDTRANS_SERVER_KEY');
  const keyFormat = classifyMidtransKey(serverKey);
  if (keyFormat === 'empty' || keyFormat === 'placeholder' || keyFormat === 'client-key') {
    return null;
  }

  const isProd =
    typeof preferProd === 'boolean'
      ? preferProd
      : cleanEnvValue(process.env.MIDTRANS_IS_PRODUCTION, 'MIDTRANS_IS_PRODUCTION').toLowerCase() === 'true';
  const baseUrl = isProd ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
  const authHeader = `Basic ${Buffer.from(`${serverKey}:`).toString('base64')}`;

  try {
    const resp = await fetch(`${baseUrl}/v2/${encodeURIComponent(orderId)}/status`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: authHeader,
      },
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      transaction_status?: string;
      fraud_status?: string;
      status_code?: string;
    };

    const txStatus = data.transaction_status;
    if (!txStatus) return null;

    if (txStatus === 'settlement' || txStatus === 'capture') {
      if (data.fraud_status === 'challenge') return 'pending';
      return 'settlement';
    }
    if (txStatus === 'expire') return 'expire';
    if (txStatus === 'cancel' || txStatus === 'deny') return 'cancel';
    return 'pending';
  } catch {
    return null;
  }
}

// Endpoint: POST /api/midtrans/webhook
// Midtrans memanggil endpoint ini ketika dana berhasil masuk / mutasi QRIS / VA diterima
app.post('/api/midtrans/webhook', (req, res) => {
  try {
    const payload = req.body || {};
    const orderId = payload.order_id || payload.orderId;
    const transactionStatus = payload.transaction_status || payload.status;
    const fraudStatus = payload.fraud_status;

    if (!orderId) {
      return res.status(400).json({ error: 'order_id tidak ditemukan pada payload webhook' });
    }

    console.log(`[Midtrans Webhook] Masuk notifikasi untuk #${orderId}: status=${transactionStatus}`);

    let newStatus: 'pending' | 'settlement' | 'expire' | 'cancel' = 'pending';

    if (
      transactionStatus === 'settlement' ||
      transactionStatus === 'capture' ||
      transactionStatus === 'success' ||
      transactionStatus === 'Lunas'
    ) {
      if (fraudStatus && fraudStatus === 'challenge') {
        newStatus = 'pending';
      } else {
        newStatus = 'settlement';
      }
    } else if (transactionStatus === 'expire') {
      newStatus = 'expire';
    } else if (transactionStatus === 'cancel' || transactionStatus === 'deny') {
      newStatus = 'cancel';
    }

    const existing = transactionsDb.get(String(orderId));
    transactionsDb.set(String(orderId), {
      ...(existing || {
        orderId: String(orderId),
        grossAmount: Number(payload.gross_amount) || 0,
      }),
      status: newStatus,
      updatedAt: Date.now(),
    });

    return res.status(200).json({
      status: 'OK',
      message: 'Webhook Midtrans berhasil diproses',
      orderId,
      midtransStatus: newStatus,
    });
  } catch (err: any) {
    console.error('[Midtrans Webhook Error]:', err);
    return res.status(500).json({ error: err?.message || 'Webhook processing failed' });
  }
});

// Endpoint: Polling Status Spesifik Pesanan (GET /api/midtrans/status/:orderId)
// Mengecek cache lokal DAN melakukan verifikasi langsung ke API Status Midtrans
// agar konfirmasi via Midtrans Payment Simulator langsung terdeteksi otomatis!
app.get('/api/midtrans/status/:orderId', async (req, res) => {
  const { orderId } = req.params;
  const existing = transactionsDb.get(String(orderId));

  // Jika sudah settlement/expire/cancel di cache, langsung kembalikan
  if (existing && existing.status !== 'pending') {
    return res.json({ orderId, status: existing.status, record: existing, found: true });
  }

  // Cek langsung ke Midtrans Status API (/v2/{orderId}/status)
  const liveStatus = await fetchMidtransLiveStatus(String(orderId), existing?.isProduction);
  if (liveStatus && liveStatus !== 'pending') {
    const updated: MidtransTx = {
      ...(existing || { orderId: String(orderId), grossAmount: 0 }),
      status: liveStatus,
      updatedAt: Date.now(),
    };
    transactionsDb.set(String(orderId), updated);
    console.log(`[Midtrans Live Status] #${orderId} terverifikasi: ${liveStatus}`);
    return res.json({ orderId, status: liveStatus, record: updated, found: true });
  }

  if (!existing) {
    return res.json({ orderId, status: 'pending', found: false });
  }
  return res.json({ orderId, status: existing.status, record: existing, found: true });
});

// Endpoint: Sinkronisasi Seluruh Status Pesanan untuk Kasir (GET /api/midtrans/all-statuses)
app.get('/api/midtrans/all-statuses', async (_req, res) => {
  const list = Array.from(transactionsDb.values());
  return res.json(list);
});

// Endpoint: Simulasi Webhook (Untuk sinkronisasi callback Snap onSuccess)
app.post('/api/midtrans/simulate-webhook', (req, res) => {
  const { orderId, transaction_status } = req.body;
  if (!orderId) {
    return res.status(400).json({ error: 'orderId wajib diisi' });
  }
  const status = transaction_status || 'settlement';
  const existing = transactionsDb.get(String(orderId));
  transactionsDb.set(String(orderId), {
    ...(existing || { orderId: String(orderId), grossAmount: 0 }),
    status,
    updatedAt: Date.now(),
  });

  console.log(`[Midtrans Sync] #${orderId} diset status=${status}`);
  return res.json({ success: true, orderId, status });
});

// Server Starter: Hubungkan Vite Middleware pada Development
async function start() {
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`UBIGO Server aktif di http://0.0.0.0:${PORT}`);
  });
}

start();
