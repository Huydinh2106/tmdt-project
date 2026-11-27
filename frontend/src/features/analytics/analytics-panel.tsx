"use client";

import { BarChart3, Database, MapPin, ScanLine, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import type { WorkspaceSummary } from "./repository";

const number = new Intl.NumberFormat("vi-VN");

export function AnalyticsPanel({ summary, pending, error, retry, emptyMessage }: {
  summary?: WorkspaceSummary;
  pending: boolean;
  error: boolean;
  retry: () => void;
  emptyMessage: string;
}) {
  const metrics = [
    { name: "Đơn vị hành chính hiện hành", value: summary?.adminUnits, Icon: ScanLine },
    { name: "Điểm quan tâm", value: summary?.pois, Icon: MapPin },
    { name: "Bản ghi nhân khẩu học", value: summary?.demographics, Icon: Users },
  ];

  return (
    <aside aria-labelledby="analytics-heading" className="overflow-hidden rounded-xl border border-border bg-background">
      <div className="border-b border-border px-4 py-4">
        <h2 id="analytics-heading" className="flex items-center gap-2.5 text-[0.95rem] font-semibold"><BarChart3 size={18} className="text-primary" aria-hidden="true" /> Tổng quan</h2>
      </div>
      <div className="space-y-4 p-4">
        <dl className="space-y-2">
          {metrics.map(({ name, value, Icon }) => (
            <div key={name} className="rounded-lg border border-border bg-slate-50/80 px-3 py-3">
              <dt className="flex items-center gap-2 text-xs leading-snug text-muted-foreground"><Icon size={15} className="shrink-0 text-primary" aria-hidden="true" /> {name}</dt>
              <dd className="mt-1.5 text-xl font-semibold tabular-nums">{value === undefined ? "—" : number.format(value)}</dd>
            </div>
          ))}
        </dl>
        {pending && <p role="status" className="text-sm text-muted-foreground">Đang tải tổng quan…</p>}
        {error && <div className="space-y-2"><p role="alert" className="text-sm text-red-700">Không thể tải tổng quan.</p><Button variant="outline" onClick={retry}>Thử lại</Button></div>}
        <section className="border-t border-border pt-4">
          <h3 className="mb-3 text-sm font-semibold">Điểm quan tâm theo nhóm</h3>
          {summary?.poiCategories.length ? (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 220, height: 192 }}>
                <BarChart data={summary.poiCategories} margin={{ top: 4, right: 4, bottom: 12, left: -18 }}>
                  <CartesianGrid vertical={false} stroke="#dbe6e5" />
                  <XAxis dataKey="category" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar name="Số lượng" dataKey="count" fill="#006c63" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="grid min-h-32 place-content-center justify-items-center gap-2 rounded-lg border border-dashed border-border bg-slate-50/70 px-3 text-center">
              <Database size={19} className="text-primary" aria-hidden="true" />
              <p className="text-xs leading-relaxed text-muted-foreground">{pending ? "Đang tải dữ liệu…" : error ? "Dữ liệu tạm thời không khả dụng." : emptyMessage}</p>
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
