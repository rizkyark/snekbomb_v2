import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_GATE_COOKIE = "snekbomb_admin_gate";
const gateSecret = () => process.env.ADMIN_GATE_SECRET ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;

export function createAdminGateValue(userId: string, expiresAt: number) {
  const secret = gateSecret();
  if (!secret) throw new Error("Secret sesi admin belum diatur.");
  const payload = `${userId}:${expiresAt}`;
  const signature = createHmac("sha256", secret).update(`v2:${payload}`).digest("base64url");
  return `${payload}.${signature}`;
}

export function isValidAdminGate(value: string | undefined, userId: string) {
  if (!value) return false;
  const splitAt = value.lastIndexOf(".");
  if (splitAt < 0) return false;
  const payload = value.slice(0, splitAt);
  const signature = value.slice(splitAt + 1);
  const separator = payload.lastIndexOf(":");
  if (separator < 0 || payload.slice(0, separator) !== userId) return false;
  const expiresAt = Number(payload.slice(separator + 1));
  if (!Number.isInteger(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) return false;
  const secret = gateSecret();
  if (!secret) return false;
  // Version the signature so old /admin-only cookies are rejected after moving the
  // PIN gate to a root-scoped cookie that can reach /api/admin routes too.
  const expected = createHmac("sha256", secret).update(`v2:${payload}`).digest();
  let provided: Buffer;
  try { provided = Buffer.from(signature, "base64url"); } catch { return false; }
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}
