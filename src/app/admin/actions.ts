"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createSupabaseServer } from "@/lib/supabase-server";
import { ADMIN_GATE_COOKIE, isValidAdminGate } from "@/lib/admin-pin";

async function adminClient() {
  const db = await createSupabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") throw new Error("Akses admin diperlukan.");
  const jar = await cookies();
  if (!isValidAdminGate(jar.get(ADMIN_GATE_COOKIE)?.value, user.id)) redirect("/akses-admin");
  return { db, user };
}

function finish(message: string): never {
  revalidatePath("/admin");
  redirect(`/admin?success=${encodeURIComponent(message)}`);
}

export async function reviewPayment(form: FormData) {
  const { db, user } = await adminClient();
  const id = String(form.get("order_id"));
  const decision = String(form.get("decision"));
  const note = String(form.get("note") ?? "").slice(0, 500);
  if (!["paid", "rejected"].includes(decision)) throw new Error("Status pembayaran tidak valid.");
  const { error } = await db.from("orders").update({ payment_status: decision }).eq("id", id);
  if (error) throw new Error(error.message);
  await db.from("payment_proofs").update({ reviewed_at: new Date().toISOString(), reviewer_id: user.id, review_note: note }).eq("order_id", id).is("reviewed_at", null);
  finish(decision === "paid" ? "Pembayaran berhasil diverifikasi." : "Bukti pembayaran berhasil ditolak.");
}

export async function updateFulfillment(form: FormData) {
  const { db } = await adminClient();
  const id = String(form.get("order_id"));
  const status = String(form.get("fulfillment_status"));
  if (!["received", "in_production", "ready", "completed", "cancelled"].includes(status)) throw new Error("Status tidak valid.");
  const { error } = await db.from("orders").update({ fulfillment_status: status }).eq("id", id);
  if (error) throw new Error(error.message);
  finish("Status pesanan berhasil diperbarui.");
}

export async function setRole(form: FormData) {
  const { db } = await adminClient();
  const email = String(form.get("email") ?? "").trim();
  const role = String(form.get("role") ?? "");
  const { error } = await db.rpc("admin_set_user_role", { p_email: email, p_role: role });
  if (error) throw new Error(error.message);
  finish(role === "admin" ? "Akses admin berhasil diberikan." : "Akses admin berhasil dicabut.");
}

export async function saveStoreSettings(form: FormData) {
  const { db } = await adminClient();
  const methods = form.getAll("fulfillment_methods").map(String).filter((x) => ["pickup", "delivery"].includes(x));
  const values = {
    fulfillment_configured: methods.length > 0,
    fulfillment_methods: methods,
    min_lead_days: Number(form.get("min_lead_days")),
    payment_deadline_hours: Number(form.get("payment_deadline_hours")),
    bank_name: String(form.get("bank_name") ?? ""),
    bank_account_name: String(form.get("bank_account_name") ?? ""),
    bank_account_number: String(form.get("bank_account_number") ?? ""),
    whatsapp_number: String(form.get("whatsapp_number") ?? "").replace(/\D/g, ""),
  };
  if (!Number.isInteger(values.min_lead_days) || values.min_lead_days < 0 || !Number.isInteger(values.payment_deadline_hours) || values.payment_deadline_hours < 1) throw new Error("Lead time atau batas pembayaran tidak valid.");
  const { error } = await db.from("store_settings").update(values).eq("id", true);
  if (error) throw new Error(error.message);
  finish("Pengaturan toko berhasil disimpan.");
}

export async function setOperatingMode(form: FormData) {
  const { db } = await adminClient();
  const mode = String(form.get("operating_mode"));
  if (!["dev", "production"].includes(mode)) throw new Error("Mode website tidak valid.");
  const { error } = await db.from("store_settings").update({ operating_mode: mode }).eq("id", true);
  if (error) throw new Error(error.message);
  finish(`Mode website berhasil diubah ke ${mode === "dev" ? "Development" : "Production"}.`);
}

export async function saveProductionDay(form: FormData) {
  const { db } = await adminClient();
  const date = String(form.get("date") ?? "");
  const capacity = Number(form.get("capacity_units"));
  const closed = form.get("closed") === "on";
  const note = String(form.get("note") ?? "").slice(0, 200);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isInteger(capacity) || capacity < 0 || capacity > 10000) throw new Error("Tanggal atau kapasitas tidak valid.");
  const { error } = await db.from("production_days").upsert({ date, capacity_units: capacity, closed, note: note || null });
  if (error) throw new Error(error.message);
  finish("Tanggal produksi berhasil disimpan.");
}

export async function removeProductionDay(form: FormData) {
  const { db } = await adminClient();
  const date = String(form.get("date"));
  const { error } = await db.from("production_days").delete().eq("date", date);
  if (error) throw new Error(error.message);
  finish("Tanggal produksi berhasil dihapus.");
}

export async function signOut() {
  const db = await createSupabaseServer();
  await db.auth.signOut();
  const jar = await cookies();
  jar.delete(ADMIN_GATE_COOKIE);
  redirect("/login");
}
