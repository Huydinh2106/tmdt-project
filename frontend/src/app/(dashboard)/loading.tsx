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
      <header className="absolute left-3 right-3 top-3 z-20 grid h-[2.65rem] grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex h-full w-fit items-center gap-2 justify-self-start rounded-full border border-white/90 bg-white/90 px-2 pr-4 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_18px_40px_-16px_rgba(13,39,62,0.18),0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl lg:invisible">
          <div className="h-7 w-7 animate-pulse rounded-full bg-[#cdeee3]" />
          <div className="hidden h-4 w-24 animate-pulse rounded-full bg-[#e6eef4] sm:block" />
        </div>

        <div className="hidden h-full items-center justify-center md:flex">
          <div className="h-full w-80 animate-pulse rounded-full border border-white/90 bg-white/90 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_18px_40px_-16px_rgba(13,39,62,0.18),0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl" />
        </div>

        <div className="hidden h-full items-center justify-end justify-self-end md:flex lg:invisible">
          <div className="h-full w-24 animate-pulse rounded-full border border-white/90 bg-white/90 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_18px_40px_-16px_rgba(13,39,62,0.18),0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl" />
        </div>
      </header>

      {/* Unified Seamless Left Sidebar Dock (Brand + Rail + Panel) */}
      <aside
        aria-hidden="true"
        className="absolute bottom-2.5 left-2.5 top-2.5 z-10 hidden w-[24rem] flex-col overflow-hidden rounded-[1.35rem] border border-white/90 bg-white/90 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_18px_40px_-16px_rgba(13,39,62,0.18),0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl lg:flex"
      >
        <div className="flex h-[3.1rem] items-center justify-between border-b border-[#dbe6ee] px-4">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 animate-pulse rounded-lg bg-[#cdeee3]" />
            <div className="space-y-1">
              <div className="h-3.5 w-16 animate-pulse rounded-full bg-[#dce7f0]" />
              <div className="h-2.5 w-24 animate-pulse rounded-full bg-[#ebf2f7]" />
            </div>
          </div>
          <div className="h-7 w-7 animate-pulse rounded-full bg-[#eef4f8]" />
        </div>

        <div className="flex min-h-0 flex-1">
          <div className="flex w-[4.85rem] flex-none flex-col justify-between border-r border-[#dbe6ee] bg-[#f4f9fd]/50 p-1.5">
            <div className="flex flex-col gap-1.5">
              <div className="h-14 animate-pulse rounded-2xl bg-[#cdeee3]" />
              <div className="h-14 animate-pulse rounded-2xl bg-[#eef4f8]" />
              <div className="h-14 animate-pulse rounded-2xl bg-[#eef4f8]" />
              <div className="h-14 animate-pulse rounded-2xl bg-[#eef4f8]" />
              <div className="h-14 animate-pulse rounded-2xl bg-[#eef4f8]" />
            </div>
            <div className="border-t border-[#dbe6ee] pt-2">
              <div className="h-14 animate-pulse rounded-2xl bg-[#cdeee3]" />
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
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
        </div>
      </aside>

      {/* Floating Rounded Map Tools */}
      <div className="absolute right-3 top-[4.4rem] z-10 flex flex-col items-center gap-2 lg:right-[23.25rem]">
        <div className="h-[4.8rem] w-10 animate-pulse rounded-full border border-white/90 bg-white/90 shadow-[0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl" />
        <div className="h-10 w-10 animate-pulse rounded-full border border-white/90 bg-white/90 shadow-[0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl" />
        <div className="h-10 w-10 animate-pulse rounded-full border border-white/90 bg-white/90 shadow-[0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl" />
      </div>

      {/* Unified Seamless Right Inspector Dock */}
      <aside
        aria-hidden="true"
        className="absolute bottom-2.5 right-2.5 top-2.5 z-10 hidden w-[21rem] flex-col overflow-hidden rounded-[1.35rem] border border-white/90 bg-white/90 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_18px_40px_-16px_rgba(13,39,62,0.18),0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-xl lg:flex"
      >
        <div className="flex h-[3.1rem] items-center justify-between border-b border-[#dbe6ee] px-3.5">
          <div className="flex items-center gap-2">
            <div className="h-3.5 w-16 animate-pulse rounded-full bg-[#e6eef4]" />
            <div className="h-7 w-28 animate-pulse rounded-full bg-[#eef4f8]" />
          </div>
          <div className="h-7 w-7 animate-pulse rounded-full bg-[#eef4f8]" />
        </div>

        <div className="border-b border-[#dbe6ee] px-3 py-2">
          <div className="h-8 w-full animate-pulse rounded-full bg-[#eef4f8]" />
        </div>

        <div className="flex min-h-0 flex-1 flex-col divide-y divide-[#dbe6ee]">
          <div className="flex flex-col gap-3 p-4">
            <div className="h-4 w-32 animate-pulse rounded-full bg-[#e6eef4]" />
            <div className="grid grid-cols-2 gap-2.5">
              <div className="h-16 animate-pulse rounded-2xl bg-white" />
              <div className="h-16 animate-pulse rounded-2xl bg-white" />
            </div>
          </div>
          <div className="flex flex-col gap-2.5 p-4">
            <div className="h-4 w-36 animate-pulse rounded-full bg-[#e6eef4]" />
            <div className="h-12 w-full animate-pulse rounded-2xl bg-white" />
            <div className="h-12 w-full animate-pulse rounded-2xl bg-white" />
            <div className="h-12 w-full animate-pulse rounded-2xl bg-white" />
          </div>
          <div className="p-4">
            <div className="h-4 w-36 animate-pulse rounded-full bg-[#cdeee3]" />
            <div className="mt-3 h-3 w-full animate-pulse rounded-full bg-[#eef4f8]" />
          </div>
        </div>
      </aside>
    </main>
  );
}
