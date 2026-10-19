import { AuthForm } from "@/components/auth-form";
import { Brand } from "@/components/brand";
export default function LoginPage(){return <main className="min-h-screen px-5 py-8"><div className="mx-auto max-w-md"><Brand/><section className="mt-12 rounded-3xl bg-white p-7 shadow-soft"><p className="text-xs font-bold uppercase tracking-widest text-jam">Dashboard Snek Bomb</p><h1 className="display mt-2 text-3xl font-bold">Masuk</h1><AuthForm mode="login"/></section></div></main>}
