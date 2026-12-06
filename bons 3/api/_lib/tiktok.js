// TikTok Events API (server-side). Usa o mesmo event_id do pixel do navegador,
// então o TikTok deduplica e conta a compra uma vez só.
import crypto from "node:crypto";
import { TIKTOK } from "./config.js";

const sha256 = (v) => crypto.createHash("sha256").update(v, "utf8").digest("hex");

function phoneE164(p) {
  const d = String(p || "").replace(/\D/g, "");
  if (!d) return "";
  return "+" + (d.length <= 11 ? "55" + d : d);
}

export function purchaseEventId(paymentCode) {
  return "tt_purchase_" + paymentCode;
}

export async function sendTikTokEvent({ event, eventId, customer = {}, ctx = {}, properties = {} }) {
  if (!TIKTOK.pixelId || !TIKTOK.accessToken) return { sent: false, reason: "not_configured" };

  const user = {};
  const email = String(customer.email || "").trim().toLowerCase();
  const phone = phoneE164(customer.phone);
  const doc = String(customer.document || "").replace(/\D/g, "");
  if (email) user.email = sha256(email);
  if (phone) user.phone = sha256(phone);
  if (doc) user.external_id = sha256(doc);
  if (ctx.ip) user.ip = ctx.ip;
  if (ctx.ua) user.user_agent = ctx.ua;
  if (ctx.ttclid) user.ttclid = ctx.ttclid;
  if (ctx.ttp) user.ttp = ctx.ttp;

  const body = {
    event_source: "web",
    event_source_id: TIKTOK.pixelId,
    data: [
      {
        event,
        event_id: eventId,
        event_time: Math.floor(Date.now() / 1000),
        user,
        page: ctx.url ? { url: ctx.url } : undefined,
        properties,
      },
    ],
  };
  if (TIKTOK.testEventCode) body.test_event_code = TIKTOK.testEventCode;

  try {
    const r = await fetch("https://business-api.tiktok.com/open_api/v1.3/event/track/", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Access-Token": TIKTOK.accessToken },
      body: JSON.stringify(body),
    });
    const d = await r.json().catch(() => ({}));
    if (d.code !== 0) console.error("[tiktok] erro", r.status, JSON.stringify(d));
    return { sent: d.code === 0, response: d };
  } catch (e) {
    console.error("[tiktok] falha", e && e.message);
    return { sent: false, reason: "network" };
  }
}

// Compra server-side a partir do pagamento já confirmado na Mangofy.
// ctxExtra (ip/ua/ttp do navegador) completa o que veio na metadata.
export async function sendPurchase(code, pay, ctxExtra = {}, offers = {}) {
  const meta = pay.metadata || {};
  const offerId = meta.offer_id || pay.items?.[0]?.code || "default";
  const value = Number(pay.payment_amount || 0) / 100;
  if (!(value > 0)) return { sent: false, reason: "invalid_value" };
  const pick = (k) => ctxExtra[k] || meta[k] || "";
  return sendTikTokEvent({
    event: "CompletePayment",
    eventId: purchaseEventId(code),
    customer: pay.customer || {},
    ctx: { ip: pick("ip"), ua: pick("ua"), ttclid: pick("ttclid"), ttp: pick("ttp"), url: pick("url") },
    properties: {
      currency: "BRL",
      value,
      order_id: code,
      content_type: "product",
      contents: [{ content_id: offerId, content_name: offers[offerId]?.name || offerId, quantity: 1, price: value }],
    },
  });
}
