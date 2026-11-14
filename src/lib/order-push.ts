import { sendNotification, setVapidDetails, type PushSubscription } from "web-push";
import { createSupabaseAdmin } from "@/lib/supabase-server";

type PushSubscriptionRecord = { id: string; subscription: PushSubscription };

export async function notifyAdminsOfOrder(order: { orderNumber: string; customerName: string; total: number }) {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return;

  try {
    setVapidDetails(subject, publicKey, privateKey);
    const db = createSupabaseAdmin();
    const { data: admins, error: adminError } = await db.from("profiles").select("id").eq("role", "admin");
    if (adminError) throw adminError;
    const adminIds = (admins ?? []).map((admin) => admin.id);
    if (adminIds.length === 0) return;
    const { data, error } = await db.from("admin_push_subscriptions").select("id,subscription").in("user_id", adminIds);
    if (error) throw error;
    const payload = JSON.stringify({
      title: `Pesanan baru ${order.orderNumber}`,
      body: `${order.customerName} · Rp${new Intl.NumberFormat("id-ID").format(order.total)}`,
      url: "/admin/pesanan",
      tag: `order-${order.orderNumber}`,
    });
    await Promise.all((data ?? []).map(async (record: PushSubscriptionRecord) => {
      try {
        await sendNotification(record.subscription, payload, { TTL: 60 * 60 });
      } catch (error) {
        if (typeof error === "object" && error !== null && "statusCode" in error && (error.statusCode === 404 || error.statusCode === 410)) {
          await db.from("admin_push_subscriptions").delete().eq("id", record.id);
          return;
        }
        console.error("Push notification pesanan gagal dikirim:", error instanceof Error ? error.message : "unknown error");
      }
    }));
  } catch (error) {
    console.error("Push notification admin gagal diproses:", error instanceof Error ? error.message : "unknown error");
  }
}

export async function sendAdminPushTest(userId: string, order: { orderNumber: string; customerName: string }) {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) {
    return { ok: false, error: "Push belum dikonfigurasi. Atur VAPID keys di environment terlebih dahulu." };
  }

  try {
    setVapidDetails(subject, publicKey, privateKey);
    const db = createSupabaseAdmin();
    const { data, error } = await db.from("admin_push_subscriptions").select("id,subscription").eq("user_id", userId);
    if (error) throw error;
    if (!data?.length) {
      return { ok: false, error: "Belum ada perangkat dengan push aktif. Aktifkan notifikasi dari dashboard admin di perangkat ini." };
    }

    const payload = JSON.stringify({
      title: "Tes push notification",
      body: `Tes berhasil · Pesanan ${order.orderNumber} (${order.customerName})`,
      url: "/admin/pesanan",
      tag: "snekbomb-push-test",
    });
    const results = await Promise.all(data.map(async (record) => {
      try {
        await sendNotification(record.subscription as PushSubscription, payload, { TTL: 60 * 5 });
        return true;
      } catch (sendError) {
        if (typeof sendError === "object" && sendError !== null && "statusCode" in sendError && (sendError.statusCode === 404 || sendError.statusCode === 410)) {
          await db.from("admin_push_subscriptions").delete().eq("id", record.id);
        }
        console.error("Tes push admin gagal dikirim:", sendError instanceof Error ? sendError.message : "unknown error");
        return false;
      }
    }));
    if (!results.some(Boolean)) return { ok: false, error: "Push gagal dikirim ke perangkat ini. Periksa izin notifikasi browser." };
    return { ok: true };
  } catch (error) {
    const detail = typeof error === "object" && error !== null
      ? error as { message?: unknown; code?: unknown; details?: unknown }
      : {};
    const message = typeof detail.message === "string" ? detail.message : error instanceof Error ? error.message : "unknown error";
    const code = typeof detail.code === "string" ? detail.code : "";
    console.error("Tes push admin gagal diproses:", JSON.stringify({ code: code || undefined, message, details: typeof detail.details === "string" ? detail.details : undefined }));
    if (code === "42P01" || code === "PGRST205" || message.includes("admin_push_subscriptions")) {
      return { ok: false, error: "Tabel push admin belum tersedia di Supabase. Jalankan migration 202611140001_admin_push_subscriptions.sql." };
    }
    if (/vapid|public key|private key/i.test(message)) {
      return { ok: false, error: `Konfigurasi VAPID ditolak: ${message.slice(0, 300)}` };
    }
    return { ok: false, error: `Push belum dapat diproses (${code || "server error"}). Periksa log terminal untuk detail.` };
  }
}
