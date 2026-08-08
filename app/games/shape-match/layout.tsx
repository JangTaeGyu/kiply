import { gameMetadata } from '@/lib/gameMetadata';

export const metadata = gameMetadata('shape-match');

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
