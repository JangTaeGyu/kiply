import { gameMetadata } from '@/lib/gameMetadata';

export const metadata = gameMetadata('memory-match');

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
