import { headers } from "next/headers";

/** Địa chỉ gốc của trang đang gửi yêu cầu, dùng để tạo link quay về sau Google hoặc email. */
export async function requestOrigin() {
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");
  if (origin) return origin;
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return host ? `${protocol}://${host}` : null;
}
