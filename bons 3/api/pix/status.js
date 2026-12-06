// Consulta o status do Pix na Mangofy. transactionId = payment_code.
// Quando aprovado, também manda a compra server-side pro TikTok (backup do webhook;
// o event_id é o mesmo, então o TikTok conta uma vez só).
import { OFFERS, mangofyJson, isPaid } from "../_lib/config.js";
import { sendPurchase } from "../_lib/tiktok.js";

function cookie(req, name) {
  const m = String(req.headers.cookie || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[1]) : "";
}

export default async function handler(req, res) {
  const code = String(req.query.transactionId || "");
  if (!/^[\w-]{3,100}$/.test(code)) return res.status(400).json({ error: "transactionId inválido" });

  try {
    const r = await mangofyJson(`/api/v1/payment/${encodeURIComponent(code)}`, { method: "GET" });
    res.setHeader("Cache-Control", "no-store");
    if (!r.ok) return res.status(200).json({ status: "pending" });
    const paid = isPaid(r.data.payment_status);
    if (paid) {
      await sendPurchase(code, r.data, {
        ip: String(req.headers["x-forwarded-for"] || "").split(",")[0].trim(),
        ua: req.headers["user-agent"],
        ttp: cookie(req, "_ttp"),
      }, OFFERS);
    }
    return res.status(200).json({ status: paid ? "COMPLETED" : r.data.payment_status || "pending" });
  } catch (e) {
    return res.status(502).json({ error: "Gateway indisponível" });
  }
}
