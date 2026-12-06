import type { Metadata } from 'next';
import './globals.css';
import { AppShell } from '@/components/AppShell';

const siteUrl =
  process.env.APP_URL?.startsWith('http')
    ? process.env.APP_URL
    : 'https://mayurien.com';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'MayurienShop — Stationery Estetik, Planner & Desk Accessories',
  description:
    'Toko online pernak-pernik alat tulis estetik, planner, jurnal, washi tape, dan aksesori meja gemas. Dilengkapi promo voucher, checkout cepat, dan asisten Tanya CS AI.',
  openGraph: {
    title: 'MayurienShop — Little Things, Big Happiness!',
    description:
      'Toko online pernak-pernik alat tulis estetik, planner, jurnal, dan aksesori meja gemas dengan promo voucher & layanan Tanya CS AI.',
    url: siteUrl,
    siteName: 'MayurienShop',
    locale: 'id_ID',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MayurienShop — Little Things, Big Happiness!',
    description:
      'Toko online pernak-pernik alat tulis estetik, planner, jurnal, dan aksesori meja gemas.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Epilogue:ital,wght@0,500;0,600;0,700;0,800;1,700&family=Fredoka:wght@500;600;700&family=Nunito+Sans:opsz,wght@6..12,400;6..12,600;6..12,700;6..12,800&family=Quicksand:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#fcf9f8] text-[#1c1b1b] dark:bg-[#1b1a22] dark:text-[#f5f3f7] antialiased transition-colors duration-200">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
