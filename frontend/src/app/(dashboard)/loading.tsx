export default function LoadingDashboard() {
  return (
    <main
      role="status"
      aria-label="Đang tải không gian bản đồ"
      className="relative h-dvh w-full overflow-hidden bg-[#dbe8f0] text-[#0f2536]"
      style={{
        backgroundImage:
          "radial-gradient(circle at 22% 24%, rgba(16, 165, 131, 0.12), transparent 45%), radial-gradient(circle at 78% 72%, rgba(37, 99, 235, 0.09), transparent 48%), linear-gradient(rgba(30, 72, 102, 0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(30, 72, 102, 0.07) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 100% 100%, 64px 64px, 64px 64px",
      }}
    >
      {/* Floating Split Liquid Glass Header Islands */}
      <header className="absolute left-3 right-3 top-3 z-20 flex h-[2.95rem] items-center justify-between gap-3">
        <div className="flex h-full items-center gap-2 rounded-full border border-white/90 bg-white/90 px-2 pr-4 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_18px_40px_-16px_rgba(13,39,62,0.18),0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl">
          <div className="h-8 w-8 animate-pulse rounded-full bg-[#cdeee3]" />
          <div className="hidden h-4 w-24 animate-pulse rounded-full bg-[#e6eef4] sm:block" />
        </div>

        <div className="hidden h-full flex-1 items-center justify-center gap-2 md:flex">
          <div className="h-full w-80 animate-pulse rounded-full border border-white/90 bg-white/90 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_18px_40px_-16px_rgba(13,39,62,0.18),0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl" />
          <div className="h-full w-32 animate-pulse rounded-full border border-white/90 bg-white/90 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_18px_40px_-16px_rgba(13,39,62,0.18),0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl" />
        </div>

        <div className="flex h-full items-center gap-2">
          <div className="h-full w-28 animate-pulse rounded-full border border-white/90 bg-[#cdeee3] shadow-[0_0_0_1px_rgba(15,44,68,0.08)]" />
        </div>
      </header>

      {/* Left Floating Tab Pill + Control Card */}
      <aside className="absolute left-3 top-[4.4rem] z-10 hidden w-[20.5rem] flex-col gap-2.5 lg:flex">
        <div className="grid grid-cols-5 gap-1.5 rounded-full border border-white/90 bg-white/90 p-1.5 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_18px_40px_-16px_rgba(13,39,62,0.18),0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl">
          <div className="h-8 animate-pulse rounded-full bg-[#cdeee3]" />
          <div className="h-8 animate-pulse rounded-full bg-[#eef4f8]" />
          <div className="h-8 animate-pulse rounded-full bg-[#eef4f8]" />
          <div className="h-8 animate-pulse rounded-full bg-[#eef4f8]" />
          <div className="h-8 animate-pulse rounded-full bg-[#eef4f8]" />
        </div>
        <div className="flex flex-col gap-3 rounded-[1.55rem] border border-white/90 bg-white/90 p-4 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_18px_40px_-16px_rgba(13,39,62,0.18),0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <div className="h-4 w-28 animate-pulse rounded-full bg-[#e6eef4]" />
            <div className="h-7 w-7 animate-pulse rounded-full bg-[#eef4f8]" />
          </div>
          <div className="h-9 w-full animate-pulse rounded-full bg-[#eef4f8]" />
          <div className="space-y-2.5">
            <div className="h-12 w-full animate-pulse rounded-2xl bg-white" />
            <div className="h-12 w-full animate-pulse rounded-2xl bg-white" />
            <div className="h-12 w-full animate-pulse rounded-2xl bg-white" />
            <div className="h-12 w-full animate-pulse rounded-2xl bg-white" />
          </div>
        </div>
      </aside>

      {/* Floating Rounded Map Tools */}
      <div className="absolute right-3 top-[4.4rem] z-10 flex flex-col items-center gap-2 lg:right-[23.25rem]">
        <div className="h-[4.8rem] w-10 animate-pulse rounded-full border border-white/90 bg-white/90 shadow-[0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl" />
        <div className="h-10 w-10 animate-pulse rounded-full border border-white/90 bg-white/90 shadow-[0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl" />
        <div className="h-10 w-10 animate-pulse rounded-full border border-white/90 bg-white/90 shadow-[0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl" />
      </div>

      {/* Right Stacked Floating Glass Insight Cards */}
      <aside className="absolute bottom-3 right-3 top-[4.4rem] z-10 hidden w-[22rem] flex-col gap-2.5 lg:flex">
        <div className="flex flex-col gap-3 rounded-[1.55rem] border border-white/90 bg-white/90 p-4 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_18px_40px_-16px_rgba(13,39,62,0.18),0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl">
          <div className="h-4 w-32 animate-pulse rounded-full bg-[#e6eef4]" />
          <div className="grid grid-cols-2 gap-2.5">
            <div className="h-16 animate-pulse rounded-2xl bg-white" />
            <div className="h-16 animate-pulse rounded-2xl bg-white" />
          </div>
        </div>
        <div className="flex flex-col gap-2.5 rounded-[1.55rem] border border-white/90 bg-white/90 p-4 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_18px_40px_-16px_rgba(13,39,62,0.18),0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl">
          <div className="h-4 w-36 animate-pulse rounded-full bg-[#e6eef4]" />
          <div className="h-12 w-full animate-pulse rounded-2xl bg-white" />
          <div className="h-12 w-full animate-pulse rounded-2xl bg-white" />
          <div className="h-12 w-full animate-pulse rounded-2xl bg-white" />
        </div>
        <div className="h-24 rounded-[1.55rem] border border-white/90 bg-white/90 p-4 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_18px_40px_-16px_rgba(13,39,62,0.18),0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl">
          <div className="h-4 w-36 animate-pulse rounded-full bg-[#cdeee3]" />
          <div className="mt-3 h-3 w-full animate-pulse rounded-full bg-[#eef4f8]" />
        </div>
      </aside>
    </main>
  );
}
