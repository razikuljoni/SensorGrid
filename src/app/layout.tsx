import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { Toaster as SonnerToaster } from '@/components/ui/sonner';
import { ThemeProvider } from '@/components/theme-provider';
import { Providers } from '@/components/providers';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://sensor-grid-gamma.vercel.app'),
  title: 'SensorGrid — Connect. Observe. Automate.',
  description:
    'Self-hosted IoT device intelligence — realtime telemetry, automations, and alerts for your sensors.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'SensorGrid — Connect. Observe. Automate.',
    description:
      'Self-hosted IoT device intelligence — realtime telemetry, automations, and alerts for your sensors.',
    url: '/',
    siteName: 'SensorGrid',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SensorGrid — Connect. Observe. Automate.',
    description:
      'Self-hosted IoT device intelligence — realtime telemetry, automations, and alerts for your sensors.',
  },
  keywords: [
    'SensorGrid',
    'IoT',
    'device intelligence',
    'telemetry',
    'automation',
    'realtime dashboard',
    'ESP32',
    'self-hosted',
  ],
  authors: [{ name: 'SensorGrid' }],
  icons: {
    icon: '/logo.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
          rel="stylesheet"
        />
        <style>{`.material-symbols-outlined { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }`}</style>
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
          <Providers>
            {children}
            <SonnerToaster richColors closeButton position="bottom-right" />
          </Providers>
        </ThemeProvider>
      </body>
    </html>
  );
}
