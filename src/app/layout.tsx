import type { Metadata, Viewport } from "next";
import { Literata, Onest } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const onest = Onest({
  variable: "--font-onest",
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
});

const literata = Literata({
  variable: "--font-literata",
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Chalkback: see what the class missed, during the lesson", template: "%s | Chalkback" },
  description:
    "Photograph a paper worksheet and Chalkback turns it into a live quiz students answer on any phone with a four-letter code. The teacher sees, question by question, what to reteach first.",
};

export const viewport: Viewport = {
  themeColor: "#f0f3f4",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${onest.variable} ${literata.variable}`}>
      <body>
        {children}
        <Toaster position="bottom-center" toastOptions={{ classNames: { toast: "font-sans" } }} />
      </body>
    </html>
  );
}
