import type { Metadata } from "next";
import "../frontend-src/index.css";
import "../frontend-src/App.css";
import "../frontend-src/pages/admin.css";
import "../frontend-src/pages/certificates.css";
import "../frontend-src/components/admin-layout.css";

export const metadata: Metadata = {
  title: "NammaQA Workshop Portal",
  description: "College workshop registration and certificate management",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
