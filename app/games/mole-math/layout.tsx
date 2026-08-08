import { gameMetadata } from '@/lib/gameMetadata';

export const metadata = gameMetadata('mole-math');

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
