import { Hind_Siliguri } from 'next/font/google';
import './globals.css';

const hindSiliguri = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap'
});

export const metadata = {
  title: 'হোস্টেল টালি খাতা — বাজার, মেনু ও হিসাব অ্যাপ',
  description: 'হোস্টেলের বাজার, ব্যক্তিগত হিসাব ও হিস্ট্রি, ৭ দিনের মেনু এবং Google Sheets ভিত্তিক হিসাব-নিকাশ অ্যাপ।',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'টালি খাতা'
  },
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' }
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }]
  }
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0f766e'
};

export default function RootLayout({ children }) {
  return (
    <html lang="bn" className={hindSiliguri.className}>
      <body>{children}</body>
    </html>
  );
}
