import { gameMetadata } from '@/lib/gameMetadata';

export const metadata = gameMetadata('math-pop');

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
