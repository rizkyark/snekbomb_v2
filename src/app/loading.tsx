export default function Loading() {
  return <main aria-busy="true" aria-live="polite" className="min-h-[70vh] bg-vanilla px-4 py-8 md:px-8">
    <div role="status" className="mx-auto max-w-6xl">
      <div className="mb-6 flex items-center gap-3 rounded-2xl border border-jam/10 bg-white px-4 py-3 text-sm font-semibold text-jam shadow-soft">
        <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-jam/20 border-t-jam" />
        <span>Memuat halaman…</span>
        <span className="sr-only">Mohon tunggu, halaman sedang dimuat.</span>
      </div>
      <section aria-hidden="true" className="space-y-4">
        <div className="h-12 w-2/3 animate-pulse rounded-xl bg-cocoa/10" />
        <div className="h-5 w-1/2 animate-pulse rounded-lg bg-cocoa/10" />
        <div className="grid gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => <div key={item} className="h-52 animate-pulse rounded-3xl bg-white shadow-soft" />)}
        </div>
      </section>
    </div>
  </main>;
}
