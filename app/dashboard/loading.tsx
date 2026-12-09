export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-6 w-40 rounded-lg bg-slate-200/80" />
          <div className="h-3.5 w-64 rounded-md bg-slate-200/60" />
        </div>
        <div className="h-10 w-32 rounded-xl bg-slate-200/80" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5 min-h-[156px] flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="h-4 w-3/4 rounded-md bg-slate-200/80" />
              <div className="h-4 w-1/2 rounded-md bg-slate-200/60" />
            </div>
            <div className="space-y-2.5">
              <div className="flex gap-2">
                <div className="h-5 w-16 rounded-full bg-slate-100" />
                <div className="h-5 w-20 rounded-full bg-slate-100" />
              </div>
              <div className="h-3 w-24 rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
