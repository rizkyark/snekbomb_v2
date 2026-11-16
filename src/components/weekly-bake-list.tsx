"use client";

import { useEffect, useMemo, useState } from "react";

type BakeTask = { id: string; production_date: string; menu_name: string; quantity: number; unit: string; notes: string; is_done: boolean };

function shiftDate(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function formatDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export function WeeklyBakeList({ initialProductionDate, menuOptions }: { initialProductionDate: string; menuOptions: string[] }) {
  const [productionDate, setProductionDate] = useState(initialProductionDate);
  const [tasks, setTasks] = useState<BakeTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [menuName, setMenuName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState("pcs");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetch(`/api/admin/bake-list?productionDate=${productionDate}`).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Daftar produksi gagal dimuat.");
      if (active) setTasks(data.tasks ?? []);
    }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Daftar produksi gagal dimuat."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [productionDate]);

  const remainingTasks = useMemo(() => tasks.filter((task) => !task.is_done), [tasks]);
  const shareText = useMemo(() => {
    const lines = remainingTasks.map((task) => `- ${task.menu_name}: ${task.quantity} ${task.unit}${task.notes ? ` (${task.notes})` : ""}`);
    return [`Daftar produksi Snek Bomb`, `Batch Sabtu, ${formatDate(productionDate)}`, "", ...(lines.length ? lines : ["Tidak ada item tersisa."]), "", "Mohon disiapkan untuk batch ini. Jika ada perubahan, kabari di grup. Terima kasih."].join("\n");
  }, [remainingTasks, productionDate]);

  async function addTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/bake-list", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ production_date: productionDate, menu_name: menuName, quantity, unit, notes }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Menu gagal ditambahkan.");
      setTasks((current) => [...current, data.task]);
      setMenuName(""); setQuantity(1); setUnit("pcs"); setNotes(""); setNotice("Menu berhasil ditambahkan ke daftar produksi.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Menu gagal ditambahkan."); }
    finally { setSaving(false); }
  }

  async function updateTask(task: BakeTask) {
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/admin/bake-list/${task.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ menu_name: task.menu_name, quantity: task.quantity, unit: task.unit, notes: task.notes, is_done: task.is_done }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Item gagal disimpan.");
      setTasks((current) => current.map((item) => item.id === task.id ? data.task : item));
      setNotice("Perubahan item produksi berhasil disimpan.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Item gagal disimpan."); }
    finally { setSaving(false); }
  }

  async function removeTask(task: BakeTask) {
    if (!window.confirm(`Hapus ${task.menu_name} dari daftar produksi?`)) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/admin/bake-list/${task.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Item gagal dihapus.");
      setTasks((current) => current.filter((item) => item.id !== task.id));
      setNotice("Item berhasil dihapus dari daftar produksi.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Item gagal dihapus."); }
    finally { setSaving(false); }
  }

  function changeTask(id: string, change: Partial<BakeTask>) {
    setTasks((current) => current.map((task) => task.id === id ? { ...task, ...change } : task));
  }

  return <div className="space-y-5">
    <section className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-soft sm:p-5">
      <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-jam">Batch produksi</p><p className="mt-1 break-words text-lg font-extrabold">{formatDate(productionDate)}</p></div>
      <div className="flex max-w-full flex-wrap items-center gap-2"><button type="button" onClick={() => setProductionDate((date) => shiftDate(date, -7))} aria-label="Batch sebelumnya" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-cocoa/15 font-bold">â†</button><span className="text-xs text-cocoa/55">Sabtu</span><button type="button" onClick={() => setProductionDate((date) => shiftDate(date, 7))} aria-label="Batch berikutnya" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-cocoa/15 font-bold">â†’</button><a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer" aria-disabled={!remainingTasks.length} className={`ml-1 max-w-full rounded-full px-4 py-2.5 text-center text-sm font-bold text-white ${remainingTasks.length ? "bg-[#25D366]" : "pointer-events-none bg-cocoa/30"}`}>Bagikan ke WhatsApp</a></div>
    </section>

    <section className="min-w-0 rounded-2xl bg-white p-4 shadow-soft sm:p-5"><h3 className="text-lg font-bold">Tambahkan menu ke daftar</h3><form onSubmit={addTask} className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_.7fr_.7fr_1.3fr_auto]"><label className="min-w-0 text-sm font-semibold">Menu<select required value={menuName} onChange={(event) => setMenuName(event.target.value)} className="mt-1 w-full min-w-0 rounded-xl border border-cocoa/15 bg-white px-3 py-2.5"><option value="" disabled>Pilih menu dari katalog</option>{menuOptions.map((option) => <option key={option} value={option}>{option}</option>)}</select></label><label className="min-w-0 text-sm font-semibold">Jumlah<input required type="number" min={1} max={10000} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} className="mt-1 w-full min-w-0 rounded-xl border border-cocoa/15 px-3 py-2.5"/></label><label className="min-w-0 text-sm font-semibold">Satuan<input required maxLength={20} value={unit} onChange={(event) => setUnit(event.target.value)} placeholder="pcs" className="mt-1 w-full min-w-0 rounded-xl border border-cocoa/15 px-3 py-2.5"/></label><label className="min-w-0 text-sm font-semibold">Catatan (opsional)<input maxLength={300} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Mis. packing terpisah" className="mt-1 w-full min-w-0 rounded-xl border border-cocoa/15 px-3 py-2.5"/></label><button disabled={saving || loading || menuOptions.length === 0} className="self-end rounded-full bg-jam px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">Tambah menu</button>{menuOptions.length === 0 && <p className="text-xs text-cocoa/60 sm:col-span-2 lg:col-span-5">Belum ada menu aktif di katalog. Aktifkan menu terlebih dahulu di pengaturan produk.</p>}</form></section>

    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}{notice && <p role="status" className="rounded-xl bg-green-50 p-4 text-sm text-green-900">{notice}</p>}
    <section aria-live="polite" className="min-w-0 space-y-3">{loading ? <div className="animate-pulse rounded-2xl bg-white p-8 text-sm text-cocoa/50">Memuat daftar produksiâ€¦</div> : tasks.length === 0 ? <div className="rounded-2xl bg-white p-8 text-center text-sm text-cocoa/60">Belum ada menu untuk batch ini. Tambahkan menu dan jumlah yang perlu dibuat.</div> : tasks.map((task) => <article key={task.id} className={`min-w-0 rounded-2xl border bg-white p-4 shadow-soft ${task.is_done ? "border-green-200 opacity-70" : "border-cocoa/10"}`}><div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_.6fr_.6fr_1.2fr_auto] lg:items-end"><label className="min-w-0 text-xs font-bold text-cocoa/60">Menu<select value={task.menu_name} onChange={(event) => changeTask(task.id, { menu_name: event.target.value })} className="mt-1 w-full min-w-0 rounded-xl border border-cocoa/15 bg-white px-3 py-2.5 text-sm font-semibold text-cocoa">{!menuOptions.includes(task.menu_name) && <option value={task.menu_name}>{task.menu_name} (menu lama)</option>}{menuOptions.map((option) => <option key={option} value={option}>{option}</option>)}</select></label><label className="min-w-0 text-xs font-bold text-cocoa/60">Jumlah<input type="number" min={1} max={10000} value={task.quantity} onChange={(event) => changeTask(task.id, { quantity: Number(event.target.value) })} className="mt-1 w-full min-w-0 rounded-xl border border-cocoa/15 px-3 py-2.5 text-sm text-cocoa"/></label><label className="min-w-0 text-xs font-bold text-cocoa/60">Satuan<input value={task.unit} onChange={(event) => changeTask(task.id, { unit: event.target.value })} className="mt-1 w-full min-w-0 rounded-xl border border-cocoa/15 px-3 py-2.5 text-sm text-cocoa"/></label><label className="min-w-0 text-xs font-bold text-cocoa/60">Catatan<input value={task.notes} onChange={(event) => changeTask(task.id, { notes: event.target.value })} className="mt-1 w-full min-w-0 rounded-xl border border-cocoa/15 px-3 py-2.5 text-sm text-cocoa"/></label><div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 rounded-xl bg-vanilla px-3 py-2.5 text-sm font-bold"><input type="checkbox" checked={task.is_done} onChange={(event) => changeTask(task.id, { is_done: event.target.checked })}/> Selesai</label><button type="button" onClick={() => updateTask(task)} disabled={saving} className="rounded-full bg-jam px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Simpan</button><button type="button" onClick={() => removeTask(task)} disabled={saving} className="rounded-full border border-jam/20 px-4 py-2.5 text-sm font-bold text-jam disabled:opacity-50">Hapus</button></div></div></article>)}</section>
    <p className="text-xs leading-5 text-cocoa/50">WhatsApp membagikan item yang belum ditandai selesai. Perubahan daftar tersimpan untuk semua admin.</p>
  </div>;
}

