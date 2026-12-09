import { payApi } from "../api/endpoints";

export const NETWORKS = [
  { value: "MTN", label: "MTN" },
  { value: "MOOV", label: "Moov" },
];

export const fullPhone = (value) => {
  const digits = String(value || "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.startsWith("229") ? digits : `229${digits}`;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const payinStatus = (paymentId) => payApi.statut(paymentId);

export async function waitForPayin(paymentId, { interval = 4000, timeout = 5 * 60 * 1000 } = {}) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const info = await payinStatus(paymentId);
    if (info.status === "success") return info;
    if (info.status === "failed") throw new Error("Le paiement a échoué. Vérifie ton solde puis réessaie.");
    await sleep(interval);
  }
  throw new Error("Paiement non confirmé. Valide la demande sur ton téléphone puis réessaie.");
}

export async function payPayment(payment, { phone, network } = {}) {
  if (payment.mode === "payin") {
    await payApi.initier(payment.id, { phone: fullPhone(phone), network });
    return waitForPayin(payment.id);
  }
  throw new Error("Ce moyen de paiement doit être finalisé sur le site.");
}
