import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { LanguageProvider } from "@/contexts/LanguageContext";

export const metadata: Metadata = {
  title: "Restaurant Registration",
  description: "Restaurant Login System",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const googleMapsKey = process.env.NEXT_PUBLIC_GOOGLE_API_KEY;

  return (
    <html lang="en">
      <body>
        {googleMapsKey ? (
          <Script
            src={`https://maps.googleapis.com/maps/api/js?key=${googleMapsKey}&libraries=places`}
            strategy="beforeInteractive"
          />
        ) : null}
        <LanguageProvider>
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
