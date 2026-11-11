import { createHmac, timingSafeEqual } from "node:crypto";
import { normalizePhone } from "@/lib/phone";

const grantLifetimeMs = 15 * 60 * 1000;

function signature(payload: string, phone: string) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("Order lookup signing secret is not configured.");
  return createHmac("sha256", secret).update(`${payload}.${normalizePhone(phone)}`).digest("base64url");
}

export function createOrderLookupGrant(orderId: string, phone: string) {
  const payload = Buffer.from(JSON.stringify({ orderId, expiresAt: Date.now() + grantLifetimeMs })).toString("base64url");
  return `${payload}.${signature(payload, phone)}`;
}

export function verifyOrderLookupGrant(token: string, orderId: string, phone: string) {
  try {
    const [payload, providedSignature, extra] = token.split(".");
    if (!payload || !providedSignature || extra) return false;
    const expected = Buffer.from(signature(payload, phone));
    const provided = Buffer.from(providedSignature);
    if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return false;
    const grant = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { orderId?: string; expiresAt?: number };
    return grant.orderId === orderId && Number(grant.expiresAt) > Date.now();
  } catch {
    return false;
  }
}
