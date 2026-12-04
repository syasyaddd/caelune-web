import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'Caelune — a place for us',
  description: 'A quiet little home for the memories you make together.'
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body>{children}</body></html>;
}
