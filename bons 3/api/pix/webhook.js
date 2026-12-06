// Recebe o postback da Mangofy. A Mangofy não assina o postback, então o status
// é sempre reconfirmado na API antes de disparar a compra para o TikTok.
import { OFFERS, mangofyJson, isPaid } from "../_lib/config.js";
import { sendPurchase } from "../_lib/tiktok.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  let evt = req.body || {};
  if (typeof evt === "string") { try { evt = JSON.parse(evt || "{}"); } catch { evt = {}; } }
  if (evt.data && typeof evt.data === "object" && !evt.payment_code) evt = evt.data;

  const code = String(evt.payment_code || "");
  if (!/^[\w-]{3,100}$/.test(code) || !isPaid(evt.payment_status)) {
    return res.status(200).json({ received: true });
  }

  try {
    const r = await mangofyJson(`/api/v1/payment/${encodeURIComponent(code)}`, { method: "GET" });
    if (r.ok && isPaid(r.data.payment_status)) {
      const pay = { ...r.data, metadata: { ...(r.data.metadata || {}), ...(evt.metadata || {}) } };
      await sendPurchase(code, pay, {}, OFFERS);
    }
  } catch (e) {
    console.error("[webhook] falha", e && e.message);
  }
  return res.status(200).json({ received: true });
}
