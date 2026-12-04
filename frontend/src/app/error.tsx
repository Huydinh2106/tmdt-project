"use client";

import { RefreshCw, TriangleAlert } from "lucide-react";

export default function AppError({ reset }: { reset: () => void }) {
  return (
    <main
      className="grid min-h-dvh place-items-center bg-[#dbe8f0] p-6 text-center text-[#0f2536]"
      style={{
        backgroundImage:
          "radial-gradient(circle at 22% 24%, rgba(16, 165, 131, 0.14), transparent 45%), radial-gradient(circle at 78% 72%, rgba(37, 99, 235, 0.1), transparent 48%)",
      }}
    >
      <section className="grid w-full max-w-sm justify-items-center gap-4 rounded-[1.75rem] border border-white/90 bg-white/90 p-8 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_20px_42px_-16px_rgba(13,39,62,0.2),0_0_0_1px_rgba(15,44,68,0.08)] backdrop-blur-2xl">
        <span className="grid size-12 place-items-center rounded-full border border-[#f2cbc2] bg-[#fdf1ee] text-[#bc391c] shadow-[inset_0_1px_0_#ffffff]">
          <TriangleAlert size={22} aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <h1 className="text-lg font-bold tracking-tight">Không thể tải trang</h1>
          <p className="text-sm leading-relaxed text-[#49667b]">
            Đã xảy ra sự cố ngoài ý muốn. Vui lòng thử tải lại không gian làm việc.
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="mt-1 inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-white/35 bg-gradient-to-br from-[#12ab88] via-[#08876a] to-[#066d56] px-6 text-sm font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_20px_-6px_rgba(8,135,106,0.42)] transition hover:brightness-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#08876a]"
        >
          <RefreshCw size={15} aria-hidden="true" />
          Thử lại
        </button>
      </section>
    </main>
  );
}
