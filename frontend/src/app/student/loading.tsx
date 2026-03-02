export default function StudentLoading() {
  return (
    <div className="min-h-screen bg-white p-6 font-sans animate-pulse">
      {/* Header skeleton */}
      <header className="flex justify-between items-end mb-8">
        <div>
          <div className="h-4 w-28 bg-indigo-100 rounded-full mb-2" />
          <div className="h-9 w-64 bg-slate-200 rounded-lg mb-1" />
          <div className="h-4 w-48 bg-slate-100 rounded mt-1" />
        </div>
        <div className="flex gap-3">
          <div className="h-10 w-24 bg-slate-200 rounded-full" />
          <div className="h-10 w-24 bg-slate-200 rounded-full" />
        </div>
      </header>

      {/* Stats row skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {[...Array(3)].map((_, i) => (
          <div
            key={i}
            className="h-24 bg-white rounded-2xl border border-slate-100 shadow-sm"
          />
        ))}
      </div>

      {/* Banner skeleton */}
      <div className="h-56 bg-slate-200 rounded-3xl mb-8" />

      {/* Tools grid skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <div className="h-6 w-32 bg-slate-200 rounded mb-4" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="h-24 bg-white rounded-2xl border border-slate-100"
              />
            ))}
          </div>
        </div>
        <div className="h-64 bg-white rounded-2xl border border-slate-100" />
      </div>
    </div>
  );
}
