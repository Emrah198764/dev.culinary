import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CompareProvider } from "@/contexts/CompareContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { WishlistProvider } from "@/contexts/WishlistContext";
import AuthProvider from "@/components/AuthProvider";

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
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta httpEquiv="Cache-Control" content="no-cache, no-store, must-revalidate" />
        <meta httpEquiv="Pragma" content="no-cache" />
        <meta httpEquiv="Expires" content="0" />
        <script
          dangerouslySetInnerHTML={{
            // ========================= START: Default tema light (OS dark otomatik uygulanmasın) =========================
            // Sadece localStorage'da açıkça "dark" seçilmişse dark class eklenir.
            __html: `(function(){var t=localStorage.getItem('theme');if(t==='dark')document.documentElement.classList.add('dark');else document.documentElement.classList.remove('dark');})();`,
            // ========================= END: Default tema light (OS dark otomatik uygulanmasın) =========================
          }}
        />
      </head>
      <body>
        {googleMapsKey ? (
          <Script
            src={`https://maps.googleapis.com/maps/api/js?key=${googleMapsKey}&libraries=places`}
            strategy="beforeInteractive"
          />
        ) : null}
        <AuthProvider>
          <ThemeProvider>
            <LanguageProvider>
              <CompareProvider>
                <WishlistProvider>
                  {children}
                </WishlistProvider>
              </CompareProvider>
            </LanguageProvider>
          </ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
