// Configuração compartilhada (arquivos em /api/_lib não viram rota na Vercel).
// Prefira cadastrar as chaves em Vercel > Settings > Environment Variables;
// os valores abaixo são só o fallback.

export const MANGOFY = {
  base: process.env.MANGOFY_BASE_URL || "https://checkout.mangofy.com.br",
  apiKey: process.env.MANGOFY_API_KEY || "279e6f0c61011dc5e2ab8b6dc9f19706elsrcbxpt9pkncfwrmyso8d1paovufb",
  storeCode: process.env.MANGOFY_STORE_CODE || "7a1da7cd4ca4d26aa31c9c9a121f9599",
};

export const TIKTOK = {
  pixelId: process.env.TIKTOK_PIXEL_ID || "DBKF3JJC77U0QK5QELGG",
  accessToken: process.env.TIKTOK_ACCESS_TOKEN || "bf66c28382c7bdd3abcc9638964d26331a4adb54",
  // Preencha TIKTOK_TEST_EVENT_CODE (aba "Testar eventos" do Gerenciador) só enquanto testa.
  testEventCode: process.env.TIKTOK_TEST_EVENT_CODE || "",
};

// Preços em centavos — definidos aqui, nunca pelo cliente. O cliente só manda o id da oferta.
export const OFFERS = {
  default: { amount: 2190, name: "Taxa de Confirmação" },
  up1: { amount: 2340, name: "Taxa de IOF" },
  up2: { amount: 2600, name: "Taxa Única de Ativação" },
  up3: { amount: 2500, name: "Taxa de Prioridade" },
  up4: { amount: 2200, name: "Taxa de Atualização de Vaga" },
  up5: { amount: 3276, name: "Guia de Recolhimento Única" },
  up6: { amount: 3893, name: "Taxa Administrativa" },
  up7: { amount: 2442, name: "Imposto sobre Estorno de Taxas" },
  up8: { amount: 1946, name: "Taxa Única de Liberação" },
  up9: { amount: 1473, name: "Taxa de Antecipação Prioritária" },
  up10: { amount: 4631, name: "Tributo sobre Ganhos Digitais" },
};

export function mangofyFetch(path, init = {}) {
  return fetch(MANGOFY.base + path, {
    ...init,
    headers: {
      Authorization: MANGOFY.apiKey,
      "Store-Code": MANGOFY.storeCode,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(init.headers || {}),
    },
  });
}

// A Mangofy às vezes embrulha a resposta em { data: {...} }.
export async function mangofyJson(path, init) {
  const r = await mangofyFetch(path, init);
  const j = await r.json().catch(() => ({}));
  const data = j && typeof j.data === "object" && j.data && !Array.isArray(j.data) ? j.data : j;
  return { ok: r.ok, status: r.status, data };
}

export function isPaid(s) {
  return ["approved", "paid", "completed", "confirmed", "succeeded", "authorized"].includes(String(s || "").toLowerCase().trim());
}
