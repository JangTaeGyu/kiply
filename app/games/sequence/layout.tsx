import { gameMetadata } from '@/lib/gameMetadata';

export const metadata = gameMetadata('sequence');

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
