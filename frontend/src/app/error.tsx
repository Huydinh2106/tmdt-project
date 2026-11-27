"use client";

import { Button } from "@/components/ui/button";

export default function AppError({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">Không thể tải trang</h1>
        <Button onClick={reset}>Thử lại</Button>
      </div>
    </main>
  );
}
