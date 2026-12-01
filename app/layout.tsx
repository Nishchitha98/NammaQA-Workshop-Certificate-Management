import type { Metadata } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import "../frontend-src/index.css";
import "../frontend-src/App.css";
import "../frontend-src/pages/admin.css";
import "../frontend-src/pages/certificates.css";
import "../frontend-src/components/admin-layout.css";

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NammaQA Workshop Portal",
  description: "College workshop registration and certificate management",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={bricolageGrotesque.variable}>
      <body>{children}</body>
    </html>
  );
}
