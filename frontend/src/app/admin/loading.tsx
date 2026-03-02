export default function AdminLoading() {
  return (
    <div className="flex h-screen bg-slate-50 font-sans overflow-hidden animate-pulse">
      {/* Sidebar skeleton */}
      <aside className="w-64 bg-slate-900 hidden md:flex flex-col shrink-0">
        <div className="p-6">
          <div className="h-8 w-40 bg-slate-700 rounded-lg" />
          <div className="h-3 w-24 bg-slate-800 rounded mt-2 ml-10" />
        </div>
        <nav className="flex-1 px-4 space-y-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-11 bg-slate-800 rounded-xl" />
          ))}
        </nav>
      </aside>

      {/* Main content skeleton */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b h-16 flex items-center justify-between px-8 shrink-0">
          <div className="h-6 w-32 bg-slate-200 rounded" />
          <div className="flex items-center gap-4">
            <div className="w-8 h-8 bg-slate-200 rounded-full" />
            <div className="w-8 h-8 bg-slate-200 rounded-full" />
          </div>
        </header>
        <div className="flex-1 p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[...Array(3)].map((_, i) => (
              <div
                key={i}
                className="h-28 bg-white rounded-2xl border border-slate-100"
              />
            ))}
          </div>
          <div className="h-64 bg-white rounded-2xl border border-slate-100" />
        </div>
      </main>
    </div>
  );
}
