export function getWemapToken() {
  if (process.env.WEMAP_MODE === "mock") return null;
  return process.env.WEMAP_WEB_TOKEN?.trim() || null;
}
