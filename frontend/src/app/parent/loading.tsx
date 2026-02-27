export default function ParentLoading() {
  return (
    <div className="min-h-screen bg-slate-50 p-6 font-sans animate-pulse">
      {/* Header skeleton */}
      <header className="mb-8 flex items-center justify-between">
        <div>
          <div className="h-8 w-48 bg-slate-200 rounded-lg mb-1" />
          <div className="h-4 w-72 bg-slate-100 rounded mt-1" />
        </div>
        <div className="h-9 w-28 bg-slate-200 rounded-lg" />
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left column */}
        <div className="space-y-6">
          <div className="h-52 bg-white rounded-2xl border border-slate-200" />
          <div className="h-[400px] bg-white rounded-2xl border border-slate-200" />
        </div>
        {/* Right column */}
        <div className="space-y-6">
          <div className="h-64 bg-white rounded-2xl border border-slate-200" />
          <div className="h-48 bg-white rounded-2xl border border-slate-200" />
        </div>
      </div>
    </div>
  );
}
