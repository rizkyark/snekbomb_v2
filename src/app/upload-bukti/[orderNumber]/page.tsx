import Link from "next/link";
import { Brand } from "@/components/brand";
import { OrderProofUpload } from "@/components/order-proof-upload";

export default async function UploadProofPage({ params, searchParams }: { params: Promise<{ orderNumber: string }>; searchParams: Promise<{ token?: string }> }) {
  const [{ orderNumber }, { token }] = await Promise.all([params, searchParams]);
  return <main className="min-h-screen px-5 py-7"><header className="mx-auto flex max-w-3xl items-center justify-between"><Brand/><Link href="/" className="text-sm font-bold text-jam">Kembali ke toko</Link></header><section className="mx-auto mt-10 max-w-xl rounded-[2rem] bg-white p-7 shadow-soft md:p-10"><p className="text-xs font-bold uppercase tracking-widest text-jam">Pembayaran pesanan</p><h1 className="display mt-2 text-3xl font-bold">Upload bukti transfer</h1><p className="mt-3 text-sm leading-6 text-cocoa/65">Nomor pesanan <b className="text-cocoa">{orderNumber}</b>. Bukti akan dikirim ke admin untuk diperiksa; pesanan belum otomatis dianggap lunas.</p>{token ? <OrderProofUpload orderNumber={orderNumber} token={token}/> : <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800">Tautan upload tidak lengkap. Cari pesananmu kembali untuk membuat tautan baru.</p>}<Link href="/cek-pesanan" className="mt-5 inline-block text-sm font-bold text-jam underline">Kembali ke cek pesanan</Link></section></main>;
}
