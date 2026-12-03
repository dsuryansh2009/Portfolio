export default function BlogLoading() {
  return (
    <div className="min-h-screen w-full bg-[#050505] text-white pb-32">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-24 md:pt-32">
        <div className="flex flex-col items-center justify-center text-center mb-12">
          <div className="h-9 w-40 rounded-xl bg-white/10 animate-pulse" />
          <div className="h-4 w-56 rounded-lg bg-white/5 animate-pulse mt-3" />
        </div>

        <div className="flex flex-col space-y-8">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="w-full rounded-3xl bg-white/[0.02] border border-white/5 p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-white/10 animate-pulse" />
                <div className="h-4 w-24 rounded bg-white/10 animate-pulse" />
              </div>
              <div className="space-y-2">
                <div className="h-4 w-full rounded bg-white/10 animate-pulse" />
                <div className="h-4 w-4/5 rounded bg-white/5 animate-pulse" />
              </div>
              <div className="flex gap-3 pt-2">
                <div className="h-7 w-14 rounded-full bg-white/5 animate-pulse" />
                <div className="h-7 w-14 rounded-full bg-white/5 animate-pulse" />
                <div className="h-7 w-24 rounded-full bg-white/5 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
