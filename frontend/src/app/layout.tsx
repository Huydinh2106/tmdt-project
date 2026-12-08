import type { Metadata } from "next";
import "@fontsource-variable/roboto/wght.css";
import "@fontsource-variable/roboto/wght-italic.css";
import "wemap-gl-js/wemap-gl.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "WebGIS Thị trường Việt Nam",
  description: "Không gian phân tích thị trường và dữ liệu địa lý Việt Nam.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi"><body>{children}</body></html>;
}
