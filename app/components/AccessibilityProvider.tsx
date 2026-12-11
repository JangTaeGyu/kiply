'use client';

import { useEffect, ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { useAccessibilityStore } from '@/stores/accessibilityStore';

interface AccessibilityProviderProps {
  children: ReactNode;
}

export function AccessibilityProvider({ children }: AccessibilityProviderProps) {
  const { settings, _hasHydrated } = useAccessibilityStore();

  useEffect(() => {
    if (!_hasHydrated) return;

    const body = document.body;

    // High contrast mode
    if (settings.highContrast) {
      body.classList.add('high-contrast');
    } else {
      body.classList.remove('high-contrast');
    }

    // Large text mode
    if (settings.largeText) {
      body.classList.add('large-text');
    } else {
      body.classList.remove('large-text');
    }

    // Reduced motion mode
    if (settings.reducedMotion) {
      body.classList.add('reduced-motion');
    } else {
      body.classList.remove('reduced-motion');
    }
  }, [settings, _hasHydrated]);

  // The .reduced-motion class only reaches CSS animations; Framer Motion
  // animations (incl. infinite loops) need MotionConfig. 'user' follows the
  // OS prefers-reduced-motion setting; the in-app toggle forces 'always'.
  // Until the store hydrates we stay on 'user', matching the server render.
  const reducedMotion = _hasHydrated && settings.reducedMotion ? 'always' : 'user';

  return <MotionConfig reducedMotion={reducedMotion}>{children}</MotionConfig>;
}
