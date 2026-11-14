export default function AdminLoading() {
  return <main aria-busy="true" aria-live="polite" className="min-h-screen bg-vanilla px-4 py-6 md:px-8 md:py-8">
    <div role="status" className="mx-auto max-w-6xl">
      <div className="mb-5 flex items-center gap-3 rounded-2xl border border-jam/10 bg-white px-4 py-3 text-sm font-semibold text-jam shadow-soft">
        <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-jam/20 border-t-jam" />
        <span>Memuat halaman admin…</span>
        <span className="sr-only">Mohon tunggu, halaman sedang dimuat.</span>
      </div>

      <header>
        <div className="h-3 w-24 animate-pulse rounded bg-cocoa/10" />
        <div className="mt-2 h-9 w-40 animate-pulse rounded-lg bg-cocoa/10" />
        <div className="mt-5 flex gap-2 overflow-hidden">
          {[96, 132, 112, 118, 104].map((width, index) => <div key={index} style={{ width }} className="h-10 shrink-0 animate-pulse rounded-full bg-white" />)}
        </div>
      </header>

      <section aria-hidden="true" className="mt-7 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((item) => <div key={item} className="h-28 animate-pulse rounded-2xl bg-white shadow-soft" />)}
        </div>
        <div className="h-56 animate-pulse rounded-2xl bg-white shadow-soft" />
      </section>
    </div>
  </main>;
}
