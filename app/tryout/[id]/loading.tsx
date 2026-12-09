export default function TryoutLoading() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col animate-pulse">
      <header className="bg-white border-b border-slate-200/70 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-slate-100" />
          <div className="h-4 w-48 rounded-md bg-slate-200/80" />
        </div>
        <div className="h-8 w-28 rounded-xl bg-slate-200/80" />
      </header>

      <main className="max-w-5xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/70 shadow-sm p-6 space-y-5">
          <div className="flex justify-between pb-4 border-b border-slate-100">
            <div className="h-6 w-36 rounded-lg bg-slate-100" />
            <div className="h-6 w-24 rounded-lg bg-slate-100" />
          </div>
          <div className="space-y-2.5">
            <div className="h-4 w-full rounded bg-slate-200/70" />
            <div className="h-4 w-5/6 rounded bg-slate-200/70" />
            <div className="h-4 w-2/3 rounded bg-slate-200/60" />
          </div>
          <div className="space-y-2.5 pt-2">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-12 w-full rounded-xl bg-slate-50 border border-slate-200/60"
              />
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 space-y-3">
          <div className="h-4 w-28 rounded bg-slate-200/70" />
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div key={idx} className="h-9 rounded-xl bg-slate-100" />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
