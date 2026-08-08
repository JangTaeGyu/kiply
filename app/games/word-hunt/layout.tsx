import { gameMetadata } from '@/lib/gameMetadata';

export const metadata = gameMetadata('word-hunt');

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
