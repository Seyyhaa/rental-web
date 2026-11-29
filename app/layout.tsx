import type { Metadata } from "next";
import "@fontsource-variable/kantumruy-pro";
import "./globals.css";
import { Shell } from "@/components/shell";

export const metadata: Metadata = {
  title: { default: "MotoKh · Motorbike & bicycle rentals", template: "%s · MotoKh" },
  description: "Find and book scooters, motorbikes and bicycles from rental shops in Cambodia.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body><Shell>{children}</Shell></body></html>;
}
