// Vercel Serverless Function — cria o Pix na Mangofy.
// Chaves e preços ficam em /api/_lib/config.js (ou em variáveis de ambiente).
import crypto from "node:crypto";
import { OFFERS, mangofyJson } from "../_lib/config.js";

function cpfValido(c) {
  if (!/^\d{11}$/.test(c) || /^(\d)\1{10}$/.test(c)) return false;
  for (const n of [9, 10]) {
    let s = 0;
    for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i);
    if (((s * 10) % 11) % 10 !== +c[n]) return false;
  }
  return true;
}

function cookie(req, name) {
  const m = String(req.headers.cookie || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[1]) : "";
}

const clip = (v, n = 255) => String(v || "").slice(0, n);

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const c = b.customer || {};
  const name = String(c.name || "").trim();
  const email = String(c.email || "").trim();
  const cellphone = String(c.cellphone || "").replace(/\D/g, "");
  const taxId = String(c.taxId || "").replace(/\D/g, "");

  if (!name || !email || cellphone.length < 10 || !cpfValido(taxId)) {
    return res.status(400).json({ error: "Dados do cliente inválidos (nome, e-mail, telefone ou CPF)." });
  }

  const offerId = Object.hasOwn(OFFERS, b.offerId) ? b.offerId : "default";
  const offer = OFFERS[offerId];
  const AMOUNT = offer.amount;

  const origin = process.env.SITE_ORIGIN || `https://${req.headers.host}`;
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "";
  const utm = new URLSearchParams(String(b.utm || ""));

  // Contexto do clique: volta no webhook (metadata) para o evento server-side do TikTok.
  const metadata = {
    offer_id: offerId,
    ttclid: clip(utm.get("ttclid") || b.ttclid),
    ttp: clip(cookie(req, "_ttp") || b.ttp),
    ip: clip(ip, 64),
    ua: clip(req.headers["user-agent"], 400),
    url: clip(req.headers.referer, 500),
    utm_source: clip(utm.get("utm_source")),
    utm_campaign: clip(utm.get("utm_campaign")),
    utm_medium: clip(utm.get("utm_medium")),
    utm_content: clip(utm.get("utm_content")),
    utm_term: clip(utm.get("utm_term")),
  };

  const payload = {
    external_code: `${offerId}-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    payment_method: "pix",
    payment_format: "regular",
    installments: 1,
    payment_amount: AMOUNT,
    shipping_amount: 0,
    postback_url: `${origin}/api/pix/webhook`,
    items: [{ code: offerId, name: offer.name, quantity: 1, price: AMOUNT, digital_flag: true }],
    customer: {
      name,
      email,
      document: taxId,
      phone: cellphone,
      ip: ip || undefined,
    },
    pix: { expires_in_days: 1 },
    extra: { metadata },
  };

  try {
    const r = await mangofyJson("/api/v1/payment", { method: "POST", body: JSON.stringify(payload) });
    const d = r.data || {};
    const pix = { ...d, ...(d.pix || {}) };
    if (!r.ok || !d.payment_code || !pix.pix_qrcode_text) {
      console.error("[mangofy] create", r.status, JSON.stringify(d).slice(0, 500));
      const msg = typeof d === "string" ? d : d.message || "Falha ao criar o Pix";
      return res.status(r.ok ? 502 : r.status >= 500 ? 502 : 400).json({ error: msg });
    }
    return res.status(200).json({
      pixCode: pix.pix_qrcode_text,
      qrCodeUrl: pix.pix_qrcode_image || null,
      transactionId: d.payment_code,
      amount: AMOUNT,
      offerId,
    });
  } catch (e) {
    return res.status(502).json({ error: "Gateway indisponível" });
  }
}
