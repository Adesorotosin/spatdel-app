import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import NotificationPermissionPrompt from "@/components/NotificationPermissionPrompt";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SPATDEL",
  description: "A better way to manage property and community living.",
  icons: {
    icon: [{ url: "/spatdel-icon.svg", type: "image/svg+xml" }],
    shortcut: ["/spatdel-icon.svg"],
    apple: [{ url: "/spatdel-icon.svg", type: "image/svg+xml" }],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <NotificationPermissionPrompt />
      </body>
    </html>
  );
}
