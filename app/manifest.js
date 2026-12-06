export default function manifest() {
  return {
    name: 'হোস্টেল টালি খাতা',
    short_name: 'টালি খাতা',
    description: 'হোস্টেলের বাজার, ব্যক্তিগত হিসাব ও হিস্ট্রি, ৭ দিনের মেনু এবং Google Sheets ডাটাবেজ অ্যাপ।',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f5f2eb',
    theme_color: '#0f766e',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any maskable'
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any maskable'
      }
    ]
  };
}
