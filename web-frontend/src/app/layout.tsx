import type { Metadata, Viewport } from 'next';
import { Inter, Poppins } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/providers/Providers';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import ChatBot from '@/components/ChatBot';
import { Toaster } from 'react-hot-toast';
import { MobileTabBar } from '@/components/app/MobileTabBar';
import { InstallPrompt } from '@/components/app/InstallPrompt';
import { OfflineBanner } from '@/components/app/OfflineBanner';
import { JsonLd } from '@/components/seo/JsonLd';
import { LOGO_URL, SITE_URL, organizationJsonLd, websiteJsonLd } from '@/lib/seo/site';

const inter = Inter({ 
  subsets: ['latin'],
  variable: '--font-inter',
});

const poppins = Poppins({ 
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-poppins',
});

export const metadata: Metadata = {
  title: 'Kisaanmela.com - Farmers\' Marketplace',
  description: 'Comprehensive farmers\' marketplace for fresh produce, livestock, seeds, equipment, and agricultural services. Connect farmers with buyers in your area.',
  keywords: 'farmers marketplace, fresh produce, livestock, seeds, equipment, agricultural services, farming, agriculture',
  authors: [{ name: 'Kisaanmela Team' }],
  creator: 'Kisaanmela.com',
  publisher: 'Kisaanmela.com',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL(SITE_URL),
  applicationName: 'KisaanMela',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
  appleWebApp: {
    capable: true,
    title: 'KisaanMela',
    statusBarStyle: 'default',
  },
  openGraph: {
    title: 'Kisaanmela.com - Farmers\' Marketplace',
    description: 'Comprehensive farmers\' marketplace for all your agricultural needs',
    siteName: 'Kisaan Mela',
    images: [{ url: LOGO_URL, width: 512, height: 512, alt: 'Kisaan Mela logo' }],
    locale: 'en_IN',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Kisaanmela.com - Farmers\' Marketplace',
    description: 'Comprehensive farmers\' marketplace for all your agricultural needs',
    images: [LOGO_URL],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: '#15803d',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${poppins.variable}`}>
      <head>
        <script src="/sw-register.js" defer></script>
      </head>
      <body className="font-sans antialiased bg-gray-50">
        <JsonLd data={[organizationJsonLd(), websiteJsonLd()]} />
        <Providers>
          <div className="min-h-screen flex flex-col pb-[calc(56px+env(safe-area-inset-bottom))] lg:pb-0">
            <OfflineBanner />
            <Header />
            <main className="flex-1">
              {children}
            </main>
            <Footer />
          </div>
          <MobileTabBar />
          <InstallPrompt />
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: '#363636',
                color: '#fff',
              },
              success: {
                duration: 3000,
                iconTheme: {
                  primary: '#22c55e',
                  secondary: '#fff',
                },
              },
              error: {
                duration: 5000,
                iconTheme: {
                  primary: '#ef4444',
                  secondary: '#fff',
                },
              },
            }}
          />
          <ChatBot />
        </Providers>
      </body>
    </html>
  );
}
