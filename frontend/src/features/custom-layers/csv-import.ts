import type { Feature, FeatureCollection, Point } from "geojson";
import { searchText } from "@/features/layers/geojson";

/** Tên cột được nhận là kinh độ / vĩ độ (so sánh sau khi bỏ dấu, chữ thường, bỏ khoảng trắng và gạch). */
const LONGITUDE_HEADERS = ["lon", "lng", "long", "longitude", "kinhdo", "x"];
const LATITUDE_HEADERS = ["lat", "latitude", "vido", "y"];

const MAX_REPORTED_ERRORS = 3;

export type CsvPointsResult = {
  collection: FeatureCollection<Point>;
  featureCount: number;
  longitudeColumn: string;
  latitudeColumn: string;
  skippedEmptyRows: number;
};

function normalizeHeader(header: string) {
  return searchText(header).replace(/[\s_\-.()]/g, "");
}

/** Chọn dấu phân cách xuất hiện nhiều nhất ở dòng tiêu đề (ngoài dấu ngoặc kép). */
function detectDelimiter(headerLine: string): string {
  const counts = new Map<string, number>([[",", 0], [";", 0], ["\t", 0]]);
  let quoted = false;
  for (const char of headerLine) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && counts.has(char)) counts.set(char, counts.get(char)! + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]![0];
}

/** Tách CSV theo RFC 4180: hỗ trợ ô có ngoặc kép, dấu phân cách và xuống dòng bên trong ngoặc. */
function parseRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]!;
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** Đọc số kiểu "105.85" hoặc "105,85" (dấu phẩy thập phân, kể cả trong ô có ngoặc kép). */
function parseCoordinate(raw: string | undefined): number | null {
  const value = (raw ?? "").trim();
  if (!value) return null;
  const normalized = /^[-+]?\d+,\d+$/.test(value) ? value.replace(",", ".") : value;
  if (!/^[-+]?\d+(\.\d+)?$/.test(normalized)) return null;
  return Number(normalized);
}

/**
 * Giải mã nội dung tệp: ưu tiên UTF-8; nếu không hợp lệ (thường gặp khi lưu CSV từ Excel trên Windows)
 * thì thử bảng mã tiếng Việt Windows-1258.
 */
export function decodeTextFile(buffer: ArrayBuffer): string {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    text = new TextDecoder("windows-1258").decode(buffer);
  }
  // Windows-1258 ghép dấu thanh tách rời; chuẩn hoá NFC để tên cột/thuộc tính giống tệp UTF-8.
  return text.normalize("NFC");
}

/** Giữ số là số để thuộc tính lọc/hiển thị đúng; còn lại giữ nguyên chuỗi. */
function propertyValue(raw: string): string | number | null {
  const value = raw.trim();
  if (value === "") return null;
  if (/^[-+]?\d+(\.\d+)?$/.test(value) && !/^0\d/.test(value)) return Number(value);
  return value;
}

/**
 * Chuyển nội dung tệp CSV có cột kinh độ/vĩ độ (WGS84) thành FeatureCollection điểm.
 * Các cột còn lại trở thành thuộc tính của từng điểm. Báo lỗi kèm số dòng trong tệp.
 */
export function csvTextToPointCollection(rawText: string, maxFeatures: number): CsvPointsResult {
  const text = rawText.replace(/^﻿/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  if (!firstLine.trim()) throw new Error("Tệp CSV trống hoặc thiếu dòng tiêu đề.");

  const delimiter = detectDelimiter(firstLine);
  const [headerRow, ...dataRows] = parseRows(text, delimiter);
  const headers = (headerRow ?? []).map((header) => header.trim());
  const normalized = headers.map(normalizeHeader);

  const lonIndex = normalized.findIndex((header) => LONGITUDE_HEADERS.includes(header));
  const latIndex = normalized.findIndex((header) => LATITUDE_HEADERS.includes(header));
  if (lonIndex < 0 || latIndex < 0) {
    throw new Error(
      `Không tìm thấy cột ${lonIndex < 0 ? "kinh độ" : "vĩ độ"}. Đặt tên cột là "longitude"/"lon"/"kinh độ" và "latitude"/"lat"/"vĩ độ".`,
    );
  }

  const features: Feature<Point>[] = [];
  const errors: string[] = [];
  let errorCount = 0;
  let skippedEmptyRows = 0;

  dataRows.forEach((cells, index) => {
    const lineNumber = index + 2; // dòng 1 là tiêu đề
    if (cells.every((cell) => cell.trim() === "")) {
      skippedEmptyRows += 1;
      return;
    }

    const lng = parseCoordinate(cells[lonIndex]);
    const lat = parseCoordinate(cells[latIndex]);
    let problem: string | null = null;
    if (lng === null || lat === null) problem = "kinh độ hoặc vĩ độ trống hay không phải số";
    else if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
      problem = Math.abs(lng) <= 90 && Math.abs(lat) <= 180
        ? "toạ độ ngoài phạm vi, có thể đã đảo cột kinh độ và vĩ độ"
        : "toạ độ ngoài phạm vi WGS84";
    }
    if (problem) {
      errorCount += 1;
      if (errors.length < MAX_REPORTED_ERRORS) errors.push(`dòng ${lineNumber}: ${problem}`);
      return;
    }

    const properties: Record<string, string | number | null> = {};
    headers.forEach((header, column) => {
      if (column === lonIndex || column === latIndex || !header) return;
      properties[header] = propertyValue(cells[column] ?? "");
    });
    features.push({ type: "Feature", geometry: { type: "Point", coordinates: [lng!, lat!] }, properties });
  });

  if (errorCount) {
    const more = errorCount > errors.length ? ` và ${errorCount - errors.length} dòng khác` : "";
    throw new Error(`Có ${errorCount} dòng toạ độ không hợp lệ (${errors.join("; ")}${more}). Sửa tệp rồi tải lại.`);
  }
  if (features.length === 0) throw new Error("Tệp CSV không có dòng dữ liệu nào.");
  if (features.length > maxFeatures) {
    throw new Error(`Tệp có ${features.length} điểm, vượt giới hạn ${maxFeatures} điểm mỗi lớp.`);
  }

  return {
    collection: { type: "FeatureCollection", features },
    featureCount: features.length,
    longitudeColumn: headers[lonIndex]!,
    latitudeColumn: headers[latIndex]!,
    skippedEmptyRows,
  };
}
