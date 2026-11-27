import type { Metadata } from "next";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "wemap-gl-js/wemap-gl.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "WebGIS Thị trường Việt Nam",
  description: "Không gian phân tích thị trường và dữ liệu địa lý Việt Nam.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi"><body>{children}</body></html>;
}
