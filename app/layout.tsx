import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/source-serif-4/standard.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'ShelfKnot — Book swaps for small groups',
  description:
    'When two can’t trade, three can. Find a circular book swap for your book club and collect everyone’s consent before moving books.',
  applicationName: 'ShelfKnot',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#fffdf9' };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
