"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [message,setMessage]=useState(""); const [busy,setBusy]=useState(false); const router=useRouter();
  const submit=async(e:React.FormEvent)=>{ e.preventDefault(); setBusy(true); setMessage("");
    const url=process.env.NEXT_PUBLIC_SUPABASE_URL; const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY??process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if(!url||!key){setMessage("Supabase belum dikonfigurasi.");setBusy(false);return;}
    const supabase=createBrowserClient(url,key,{cookieOptions:{maxAge:365*24*60*60,sameSite:"lax",secure:window.location.protocol==="https:"},auth:{persistSession:true,autoRefreshToken:true}}); const result=mode==="login"?await supabase.auth.signInWithPassword({email,password}):await supabase.auth.signUp({email,password});
    if(result.error) setMessage(result.error.message); else if(mode==="register"&&!result.data.session) setMessage("Pendaftaran berhasil. Periksa email untuk konfirmasi, lalu masuk."); else {router.push("/");router.refresh();}
    setBusy(false);
  };
  return <form onSubmit={submit} className="mt-7 space-y-4"><label className="block text-sm font-semibold">Email<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-cocoa/15 bg-white px-4 py-3 outline-none focus:border-jam" /></label><label className="block text-sm font-semibold">Kata sandi<input required minLength={8} type="password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-cocoa/15 bg-white px-4 py-3 outline-none focus:border-jam" /></label>{message&&<p role="status" className="rounded-xl bg-vanilla p-3 text-sm">{message}</p>}<button disabled={busy} className="w-full rounded-full bg-jam px-5 py-3 font-bold text-white disabled:opacity-60">{busy?"Memproses…":mode==="login"?"Masuk":"Daftar"}</button><p className="text-center text-sm text-cocoa/65">{mode==="login"?"Belum punya akun? ":"Sudah punya akun? "}<Link className="font-bold text-jam underline" href={mode==="login"?"/register":"/login"}>{mode==="login"?"Daftar":"Masuk"}</Link></p></form>;
}
