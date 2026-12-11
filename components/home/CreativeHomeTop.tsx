'use client';

import type { ReactNode } from 'react';
import { GAMES } from '@/types/game';
import { FlipBand } from './FlipBand';
import { CreativeHeroShapes } from './HeroShapes';
import { CreativeToggle } from './CreativeToggle';
import { useCreativeHome } from './useCreativeHome';

interface CreativeHomeTopProps {
  /** The active profile (useActiveProfileId()) */
  profileId: string;
  /** Page mounted and user store hydrated: until then the off state, as on the server */
  ready: boolean;
  /** The hero's wordmark row, title and subtitle for the given state */
  renderHero: (creativeOn: boolean, ideaCount: number) => ReactNode;
}

/**
 * Home hero + game bands with the creativity-mode toggle (plan §3, mockup
 * boards 01/02). Loaded with next/dynamic only in a build with the release
 * flag, so a flag-off home never evaluates the creative store.
 *
 * Off: the cobalt hero with the toggle at its foot. On: an ink hero with
 * scattered shapes, and the seven bands turned to their "만들기" faces. A
 * toggle press fades the hero and flips the bands; a restored state (page
 * load, profile switch) and reduced motion swap at once.
 */
export default function CreativeHomeTop({ profileId, ready, renderHero }: CreativeHomeTopProps) {
  const creative = useCreativeHome(profileId, ready);

  return (
    <>
      {/* The shapes live in the upper part, so the triangle sits on the toggle */}
      <header
        className={`on-dark relative flex min-h-[376px] flex-col pb-5 text-on-dark ${
          creative.on ? 'bg-ink' : 'bg-block-cobalt'
        }${creative.flip ? ' transition-colors duration-300' : ''}`}
      >
        <div className="relative flex flex-1 flex-col px-5 pt-5 pb-6">
          <CreativeHeroShapes on={creative.on} fade={creative.flip} />
          {renderHero(creative.on, creative.ideaCount)}
        </div>
        <CreativeToggle on={creative.on} onToggle={creative.toggle} animate={creative.flip} />
      </header>

      {/* One full-width band per game, edge to edge */}
      <nav aria-label="게임 목록">
        <ul className="flex flex-col">
          {GAMES.map((game, index) => (
            <li key={game.id} className="flex flex-col">
              <FlipBand game={game} index={index} variant={creative.on ? 'create' : 'play'} flip={creative.flip} />
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
