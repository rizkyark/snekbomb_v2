import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase-server";
import { AdminPinForm } from "@/components/admin-pin-form";
export const dynamic="force-dynamic";
export default async function AdminUnlockPage(){const db=await createSupabaseServer();const {data:{user}}=await db.auth.getUser();if(!user)redirect("/login");const {data:profile}=await db.from("profiles").select("role").eq("id",user.id).single();if(profile?.role!=="admin")redirect("/");return <main className="min-h-screen bg-vanilla px-5 py-12"><section className="mx-auto max-w-md rounded-3xl bg-white p-8 shadow-soft"><p className="text-xs font-bold uppercase tracking-widest text-jam">Akses terbatas</p><h1 className="display mt-2 text-3xl font-bold">Masukkan PIN admin</h1><p className="mt-3 text-sm leading-6 text-cocoa/65">PIN hanya diperiksa di server dan akses dashboard akan berakhir otomatis setelah dua jam.</p><AdminPinForm/></section></main>}
