import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import "./globals.css";

const barlow = localFont({
  src: "./fonts/barlow-condensed-700-latin.woff2",
  variable: "--font-barlow",
  weight: "700",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Chalkback: see what the class missed, during the lesson",
    template: "%s | Chalkback",
  },
  description:
    "Photograph a paper worksheet and Chalkback turns it into a live quiz students answer on any phone with a four-letter code. The teacher sees, question by question, what to reteach first.",
};

export const viewport: Viewport = {
  themeColor: "#142f3b",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={barlow.variable}>
      <body>
        {children}
        <Toaster
          position="bottom-center"
          toastOptions={{ classNames: { toast: "font-sans" } }}
        />
      </body>
    </html>
  );
}
