export default function LoadingHome() {
  return (
    <main
      role="status"
      aria-label="Đang tải trang chủ WebGIS"
      className="min-h-dvh bg-[#eef5f9] text-[#0f2536]"
    >
      <header className="border-b border-[#dbe6ee] bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1220px] items-center justify-between px-5">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 animate-pulse rounded-xl bg-[#cdeee3]" />
            <div className="space-y-1.5">
              <div className="h-3.5 w-20 animate-pulse rounded-full bg-[#dce7f0]" />
              <div className="h-2.5 w-28 animate-pulse rounded-full bg-[#e8eff5]" />
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-28 animate-pulse rounded-full bg-[#e6eef4]" />
            <div className="h-9 w-36 animate-pulse rounded-full bg-[#cdeee3]" />
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1220px] flex-col gap-6 px-5 py-8">
        <div className="h-36 w-full animate-pulse rounded-3xl border border-white/90 bg-white/85 shadow-sm" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="h-36 animate-pulse rounded-2xl bg-white/85" />
          <div className="h-36 animate-pulse rounded-2xl bg-white/85" />
          <div className="h-36 animate-pulse rounded-2xl bg-white/85" />
          <div className="h-36 animate-pulse rounded-2xl bg-white/85" />
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-56 animate-pulse rounded-2xl bg-white/85" />
          <div className="h-56 animate-pulse rounded-2xl bg-white/85" />
          <div className="h-56 animate-pulse rounded-2xl bg-white/85" />
        </div>
      </div>
    </main>
  );
}
