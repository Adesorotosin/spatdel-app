import type { Metadata } from "next";
import "./globals.css";
import NotificationPermissionPrompt from "@/components/NotificationPermissionPrompt";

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
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">
        {children}
        <NotificationPermissionPrompt />
      </body>
    </html>
  );
}
