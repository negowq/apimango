// Eventos do TikTok no checkout. Usa o pixel já carregado no <head> (DBKF3JJC77U0QK5QELGG).
// A compra usa event_id "tt_purchase_<payment_code>", o mesmo do servidor (Events API),
// então o TikTok deduplica e conta uma venda só.
(function () {
  "use strict";
  var PIXEL_ID = "DBKF3JJC77U0QK5QELGG";
  var PREFIX = "tt-sent:";

  function ttq() {
    var t = window.ttq;
    if (!t) return null;
    try { return t.instance ? t.instance(PIXEL_ID) : t; } catch (e) { return t; }
  }
  function onceKey(k) {
    try { if (localStorage.getItem(PREFIX + k)) return false; localStorage.setItem(PREFIX + k, "1"); } catch (e) {}
    return true;
  }
  function props(offerId, value) {
    return {
      content_type: "product",
      content_id: offerId,
      contents: [{ content_id: offerId, content_type: "product", quantity: 1, price: value }],
      value: value,
      currency: "BRL",
    };
  }
  function track(name, offerId, value, eventId) {
    var t = ttq();
    if (!t) return;
    try { t.track(name, props(offerId, value), eventId ? { event_id: eventId } : undefined); } catch (e) {}
  }

  window.ttTracking = Object.freeze({
    // Advanced Matching: o pixel faz o hash no navegador.
    identify: function (email, phoneDigits) {
      var t = ttq();
      if (!t) return;
      var id = {};
      if (email) id.email = String(email).trim().toLowerCase();
      if (phoneDigits) id.phone_number = "+55" + String(phoneDigits).replace(/\D/g, "");
      try { t.identify(id); } catch (e) {}
    },
    initiateCheckout: function (offerId, value) { track("InitiateCheckout", offerId, value); },
    addPaymentInfo: function (offerId, value, txId) {
      if (onceKey("api:" + txId)) track("AddPaymentInfo", offerId, value, "tt_api_" + txId);
    },
    purchase: function (offerId, value, txId) {
      if (!txId || !onceKey("purchase:" + txId)) return Promise.resolve();
      track("CompletePayment", offerId, value, "tt_purchase_" + txId);
      // dá tempo do pixel enviar antes de trocar de página
      return new Promise(function (r) { setTimeout(r, 900); });
    },
  });
})();
