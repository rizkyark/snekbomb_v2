import { requireAdminPage } from "@/lib/require-admin-page";
import { AdminShell } from "@/components/admin-shell";
import { WeeklyBakeList } from "@/components/weekly-bake-list";
import { getAdminProductionSaturday } from "@/lib/preorder-schedule";

export const dynamic = "force-dynamic";

export default async function AdminProductionPage() {
  const { user, db } = await requireAdminPage();
  const { data } = await db.from("products").select("name,variants:product_variants(name,active)").eq("active", true).eq("variants.active", true).order("sort_order");
  const menuOptions = (data ?? []).flatMap((product) => (product.variants ?? []).map((variant) => `${product.name} ${variant.name}`));
  return <AdminShell active="production" email={user.email}><section className="mx-auto mt-7 max-w-6xl"><div className="mb-5"><p className="text-xs font-bold uppercase tracking-widest text-jam">Persiapan batch</p><h2 className="display mt-1 text-2xl font-bold">Daftar produksi mingguan</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-cocoa/65">Catat menu dan jumlah yang perlu dibuat untuk batch Sabtu. Tandai yang sudah selesai, lalu bagikan daftar pekerjaan yang tersisa ke grup WhatsApp baker.</p></div><WeeklyBakeList initialProductionDate={getAdminProductionSaturday()} menuOptions={menuOptions}/></section></AdminShell>;
}
