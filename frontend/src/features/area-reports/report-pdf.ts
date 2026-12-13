import { jsPDF } from "jspdf";
import type { AreaReport } from "./report";

const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 6 });

export async function createReportPdf(report: AreaReport) {
  const pdf = new jsPDF({ putOnlyUsedFonts: true });
  await Promise.all((["Regular", "Bold"] as const).map(async (weight) => {
    const name = `BeVietnamPro-${weight}.ttf`;
    const response = await fetch(`/fonts/be-vietnam-pro/${name}`);
    if (!response.ok) throw new Error("Không tải được phông chữ báo cáo.");
    const bytes = new Uint8Array(await response.arrayBuffer());
    const binary = bytes.reduce((text, byte) => text + String.fromCharCode(byte), "");
    const style = weight === "Bold" ? "bold" : "normal";
    pdf.addFileToVFS(name, btoa(binary));
    pdf.addFont(name, "BeVietnamPro", style);
  }));

  const margin = 14;
  const ink = "#132d36";
  const muted = "#405860";
  const teal = "#007a73";
  let y = 14;
  function text(value: string, x: number, baseline: number, size: number, color = ink, bold = false) {
    pdf.setFont("BeVietnamPro", bold ? "bold" : "normal").setFontSize(size).setTextColor(color);
    pdf.text(value.normalize("NFC"), x, baseline);
  }
  function wrap(value: string, width: number, size: number, bold = false): string[] {
    pdf.setFont("BeVietnamPro", bold ? "bold" : "normal").setFontSize(size);
    return pdf.splitTextToSize(value.normalize("NFC"), width);
  }
  function fill(x: number, top: number, width: number, height: number, color: string) {
    pdf.setFillColor(color).rect(x, top, width, height, "F");
  }
  function space(height: number) {
    if (y + height > 279) {
      pdf.addPage();
      y = 19;
    }
  }
  function paragraph(value: string, size = 9, color = muted) {
    for (const line of wrap(value, 182, size)) {
      space(5);
      text(line, margin, y, size, color);
      y += 5;
    }
  }

  const title = wrap(report.title, 182, 22, true);
  fill(0, 0, 210, 36 + title.length * 10, ink);
  text(`Báo cáo phân tích khu vực  /  ${report.kind}`, margin, y, 10, "#cfe6e7");
  y = 29;
  for (const line of title) {
    text(line, margin, y, 22, "#ffffff", true);
    y += 10;
  }
  y += 11;
  for (const { label, value, unit } of report.context) {
    paragraph(`${label}  ${typeof value === "number" ? number.format(value) : value}${unit ? " " + unit : ""}`);
  }
  paragraph(`Ngày lập  ${report.date}`);
  y += 9;
  text("Chỉ tiêu khu vực", margin, y, 15, ink, true);
  y += 6;
  for (const [index, metric] of report.metrics.entries()) {
    const x = margin + 61 * index;
    fill(x, y, 59, 28, "#edf5f4");
    const labelLines = wrap(metric.label, 51, 9);
    labelLines.forEach((line, labelIndex) => text(line, x + 4, y + 6 + 4 * labelIndex, 9));
    const value = metric.value === null ? "Chưa có dữ liệu" : number.format(metric.value);
    text(value, x + 4, y + 17, 13, ink, true);
    text(metric.unit, x + 4, y + 23, 8, muted);
  }
  y += 34;
  for (const metric of report.metrics) {
    const detail = [metric.period, metric.source, metric.note].filter(Boolean).join(" · ");
    if (detail) paragraph(`${metric.label} — ${detail}`, 8);
  }

  y += 8;
  function chartHeading() {
    text("Cơ cấu điểm quan tâm", margin, y, 15, ink, true);
    y += 8;
    text("Nhóm", margin, y, 9, muted);
    text("Số điểm · Tỷ trọng", 152, y, 9, muted);
    y += 7;
  }
  space(27);
  chartHeading();
  if (!report.groups.length) paragraph("Không có điểm quan tâm trong phạm vi dữ liệu.");
  for (const group of report.groups) {
    const lines = wrap(group.category, 47, 9);
    const height = Math.max(9, lines.length * 4 + 2);
    if (y + height > 279) {
      space(height);
      chartHeading();
    }
    lines.forEach((line, index) => text(line, margin, y + 4 * index, 9));
    fill(64, y - 3, 81, 3, "#e6f1f0");
    fill(64, y - 3, 81 * group.count / (report.metrics[2].value || 1), 3, teal);
    text(`${number.format(group.count)}  ·  ${number.format(group.share)}%`, 152, y, 9, ink, true);
    y += height;
  }
  y += 5;
  paragraph(report.method);
  pdf.setProperties({ title: `Báo cáo phân tích khu vực - ${report.title}` });
  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page);
    text("WebGIS Việt Nam", margin, 288, 8, muted);
    text(`${page} / ${pages}`, 180, 288, 8, muted);
  }
  return pdf.output("blob");
}
