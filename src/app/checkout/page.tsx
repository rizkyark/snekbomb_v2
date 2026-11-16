import Link from "next/link";
import { ArrowLeft, Clock3 } from "lucide-react";
import { Brand } from "@/components/brand";
import { CheckoutForm } from "@/components/checkout-form";
import { AccountMenu } from "@/components/account-menu";
import { createSupabaseServer } from "@/lib/supabase-server";

export default async function CheckoutPage(){
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = user ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle() : { data: null };
  return <main className="min-h-screen px-5 py-6"><header className="mx-auto flex max-w-5xl items-center justify-between"><Brand/><div className="flex items-center gap-3"><Link href="/cek-pesanan" className="text-xs font-bold text-jam sm:text-sm">Cek pesanan</Link><AccountMenu email={user?.email ?? null} isAdmin={profile?.role === "admin"}/><Link href="/#menu" className="hidden items-center gap-2 text-sm font-bold text-jam sm:flex"><ArrowLeft size={16}/> Menu</Link></div></header><section className="mx-auto mt-10 max-w-2xl rounded-[2rem] border border-cocoa/10 bg-white/75 p-7 shadow-soft md:mt-16 md:p-10"><span className="grid h-12 w-12 place-items-center rounded-full bg-bomb/35 text-jam"><Clock3 size={22}/></span><p className="mt-6 text-xs font-bold uppercase tracking-[.18em] text-jam">Pre-order</p><h1 className="display mt-2 text-4xl font-bold">Checkout</h1><CheckoutForm/></section></main>
}
