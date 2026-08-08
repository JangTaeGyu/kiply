import { gameMetadata } from '@/lib/gameMetadata';

export const metadata = gameMetadata('color-touch');

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
