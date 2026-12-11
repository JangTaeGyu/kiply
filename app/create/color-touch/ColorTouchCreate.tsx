'use client';

import { useCallback, useRef, useState, type KeyboardEvent } from 'react';
import { GamePlayArea, QuestionBlock, ReadyOptionGroup } from '@/components/game';
import {
  ColoringRegions,
  CreativeReadyScreen,
  IdeaHeader,
  PictureFrame,
  RegionShape,
  josa,
  particle,
  regionPaint,
  useProfileArtworks,
} from '@/components/creative';
import { createIcon } from '@/components/icons';
import { useSound } from '@/hooks';
import { useCreativeSession } from '@/hooks/useCreativeSession';
import { useCreativeStore } from '@/stores/creativeStore';
import { useActiveProfileId } from '@/lib/profileScope';
import {
  artColor,
  COLORING_COLORS,
  COLORING_PICTURES,
  PICTURE_SIZE,
  UNCOLORED,
  findPicture,
  type ColoringArtworkData,
  type ColoringPicture,
} from '@/types/creative-content/pictures';
import { ColorSwatch } from './ColorSwatch';

/**
 * 색칠 놀이 (docs/planning/creative-mode.html §4 "04", mockup board 06).
 * Pick one of six pictures made of flat shapes, choose a color, and tap the
 * regions to fill them. Nothing is judged; "완성" saves the picture as an
 * artwork (fills per region) and shows it on the result screen.
 */

const GAME_ID = 'color-touch';

const HOW_TO = [
  '아래에서 색을 고르고 그림의 칸을 눌러 칠해요',
  '지우개로 지우고, 되돌리기로 방금 칠한 것을 되돌려요',
  '완성을 누르면 내 작품으로 저장돼요',
];

/** The eraser's brush value: it paints regions back to white */
const ERASER = UNCOLORED;
/* Short screens (max-height 700px, e.g. 320×568) tighten the question block
   and the tray and drop their small lines, so the picture keeps 290px+ and
   every region stays over 48px (plan §8). */
/** Undo steps kept */
const HISTORY = 60;


const EraserIcon = createIcon(
  'EraserIcon',
  <>
    <path d="M8 20l-4.3-4.3a2 2 0 0 1 0-2.8L13 3.6a2 2 0 0 1 2.8 0l4.6 4.6a2 2 0 0 1 0 2.8L11 20" />
    <path d="M8 20h12M9 9l6 6" />
  </>
);

const UndoIcon = createIcon(
  'UndoIcon',
  <path d="M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
);

/** The chooser thumbnail: the picture colored with its example fills */
function PictureThumb({ picture }: { picture: ColoringPicture }) {
  return (
    <svg width={56} height={56} viewBox={`0 0 ${PICTURE_SIZE} ${PICTURE_SIZE}`} className="block bg-surface">
      <ColoringRegions picture={picture} fills={picture.preview} />
    </svg>
  );
}

const PICTURE_OPTIONS = COLORING_PICTURES.map((picture) => ({
  value: picture.id,
  label: picture.name,
  icon: <PictureThumb picture={picture} />,
}));

const colorName = (brush: number) => (brush === ERASER ? '지우개' : artColor(brush)?.name ?? '');

export function ColorTouchCreate() {
  const { playSound } = useSound();
  const session = useCreativeSession({ gameId: GAME_ID });

  const [pictureId, setPictureId] = useState(COLORING_PICTURES[0].id);
  const picture = findPicture(pictureId) ?? COLORING_PICTURES[0];
  const total = picture.regions.length;

  const [fills, setFills] = useState<number[]>(() => picture.regions.map(() => UNCOLORED));
  const [history, setHistory] = useState<number[][]>([]);
  const [brush, setBrush] = useState(2);
  const [announce, setAnnounce] = useState('');
  // Roving focus over the regions (one tab stop); ring = keyboard focus shown
  const [focusIndex, setFocusIndex] = useState(0);
  const [ring, setRing] = useState<number | null>(null);
  const pictureRef = useRef<SVGSVGElement>(null);
  const savingRef = useRef(false);
  const flipRef = useRef(false);

  // Ready-screen strip: this game's pictures and all works of the profile
  const artworks = useProfileArtworks();
  const profileId = useActiveProfileId();
  const rhythms = useCreativeStore((s) => s.byProfile[profileId]?.rhythms.length ?? 0);

  /** Polite announcement; a zero-width space makes a repeat read again. */
  const say = useCallback((text: string) => {
    flipRef.current = !flipRef.current;
    setAnnounce(flipRef.current ? text : `${text}\u200B`);
  }, []);

  const filled = fills.filter((f) => f !== UNCOLORED).length;
  const colorsUsed = new Set(fills.filter((f) => f !== UNCOLORED)).size;

  const startRound = () => {
    setFills(picture.regions.map(() => UNCOLORED));
    setHistory([]);
    setBrush(2);
    setFocusIndex(0);
    setRing(null);
    setAnnounce('');
    savingRef.current = false;
    session.start();
  };

  const chooseBrush = (next: number) => {
    setBrush(next);
    playSound('click');
    say(`${colorName(next)} 골랐어요`);
  };

  const paint = (index: number) => {
    if (session.state !== 'playing') return;
    const region = picture.regions[index];
    if (fills[index] === brush) {
      const name = colorName(brush);
      say(
        brush === ERASER
          ? `${region.name}, 아직 안 칠했어요`
          : `${region.name}, 이미 ${name}${particle(name, '이/가') === '이' ? '이에요' : '예요'}`
      );
      return;
    }
    setHistory((prev) => [...prev, fills].slice(-HISTORY));
    setFills(fills.map((f, i) => (i === index ? brush : f)));
    setFocusIndex(index);
    playSound(brush === ERASER ? 'click' : 'pop');
    say(brush === ERASER ? `${region.name} 지웠어요` : `${region.name}, ${josa(colorName(brush), '으로/로')} 칠했어요`);
  };

  const undo = () => {
    const previous = history[history.length - 1];
    if (!previous) return;
    setHistory(history.slice(0, -1));
    setFills(previous);
    playSound('click');
    say('되돌렸어요');
  };

  const complete = () => {
    if (savingRef.current || filled === 0 || session.state !== 'playing') return;
    savingRef.current = true;
    const data: ColoringArtworkData = { kind: 'coloring', pictureId: picture.id, fills };
    const saved = useCreativeStore.getState().addArtwork({ gameId: GAME_ID, data });
    session.finish({
      savedId: saved.id,
      detail: { colorsUsed, regionsFilled: filled, regionsTotal: total },
    });
  };

  /** Arrows walk the regions in drawing order; Enter / Space paints. */
  const onRegionKey = (event: KeyboardEvent, index: number) => {
    let next: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % total;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + total) % total;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = total - 1;
    else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      paint(index);
      return;
    }
    if (next === null) return;
    event.preventDefault();
    setFocusIndex(next);
    pictureRef.current?.querySelector<SVGElement>(`[data-region="${next}"]`)?.focus();
  };

  if (session.state === 'ready') {
    return (
      <CreativeReadyScreen
        gameId={GAME_ID}
        howTo={HOW_TO}
        onStart={startRound}
        records={[
          {
            label: '색칠한 그림',
            value: artworks?.filter((a) => a.gameId === GAME_ID).length,
            unit: '장',
          },
          { label: '내 작품', value: artworks ? artworks.length + rhythms : undefined, unit: '개' },
        ]}
      >
        <ReadyOptionGroup
          title="그림"
          options={PICTURE_OPTIONS}
          value={pictureId}
          onChange={(id) => {
            setPictureId(id);
            playSound('click');
          }}
          columns={3}
        />
      </CreativeReadyScreen>
    );
  }

  const ringRegion = ring !== null ? picture.regions[ring] : null;

  return (
    <div className="flex flex-1 flex-col">
      <IdeaHeader
        {...session.headerProps}
        count={filled}
        unit={`/ ${total} 칸`}
        action={{ label: '완성', onClick: complete, disabled: filled === 0 }}
      />

      <QuestionBlock
        label={`그림: ${picture.name} · 칸을 누르면 고른 색이 칠해져요`}
        size="md"
        className="[@media(max-height:700px)]:min-h-0 [@media(max-height:700px)]:gap-0.5 [@media(max-height:700px)]:py-1.5"
      >
        <div className="text-[28px] leading-[1.1] [@media(max-height:700px)]:text-[22px]">마음대로 색칠해요</div>
      </QuestionBlock>

      <GamePlayArea gameId={GAME_ID}>
        {/* Absolutely placed size container, as in the other games: the
            area's height comes from flexing and is not definite. */}
        <div className="absolute inset-0 flex items-center justify-center p-2 [container-type:size]">
          <svg
            ref={pictureRef}
            viewBox={`0 0 ${PICTURE_SIZE} ${PICTURE_SIZE}`}
            role="group"
            aria-label={`${picture.name} 그림, ${total}칸 중 ${filled}칸 칠함. 화살표로 칸을 옮기고 Enter로 칠해요`}
            className="block bg-surface"
            style={{ width: 'min(100cqw, 100cqh)', height: 'min(100cqw, 100cqh)' }}
          >
            {picture.regions.map((region, index) => {
              const paintProps = regionPaint(fills[index]);
              const fill = fills[index];
              return (
                <RegionShape
                  key={index}
                  region={region}
                  {...paintProps}
                  vectorEffect="non-scaling-stroke"
                  strokeLinejoin="round"
                  role="button"
                  tabIndex={index === focusIndex ? 0 : -1}
                  aria-label={`${region.name}, ${fill === UNCOLORED ? '안 칠함' : artColor(fill)?.name}`}
                  onClick={() => paint(index)}
                  onKeyDown={(event) => onRegionKey(event, index)}
                  onFocus={(event) => {
                    setFocusIndex(index);
                    setRing(event.currentTarget.matches(':focus-visible') ? index : null);
                  }}
                  onBlur={() => setRing(null)}
                  data-region={index}
                  className={`cursor-pointer ${paintProps.className ?? ''}`}
                  // The global focus outline would box the whole region; the
                  // ring below follows its shape instead
                  style={{ outline: 'none' }}
                />
              );
            })}

            <PictureFrame />

            {/* Keyboard focus ring in the shape of the region: the spec's
                3px ring with its 2px cream gap */}
            {ringRegion && (
              <g pointerEvents="none" aria-hidden="true">
                <RegionShape
                  region={ringRegion}
                  fill="none"
                  stroke="var(--focus-gap)"
                  strokeWidth={8}
                  vectorEffect="non-scaling-stroke"
                  strokeLinejoin="round"
                />
                <RegionShape
                  region={ringRegion}
                  fill="none"
                  stroke="var(--focus)"
                  strokeWidth={4}
                  vectorEffect="non-scaling-stroke"
                  strokeLinejoin="round"
                />
              </g>
            )}
          </svg>
        </div>

        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {announce}
        </div>
      </GamePlayArea>

      <div
        className="flex shrink-0 flex-col gap-2 bg-ground px-3 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] text-ink [@media(max-height:700px)]:gap-1 [@media(max-height:700px)]:pt-1.5 [@media(max-height:700px)]:pb-[calc(6px+env(safe-area-inset-bottom))]"
      >
        <div className="flex items-baseline justify-between gap-3 px-1 [@media(max-height:700px)]:hidden">
          <h2 className="shrink-0 text-xl leading-6">색 고르기</h2>
          <p className="min-w-0 truncate text-xs font-extrabold">
            {brush === ERASER ? '지우개로 칸을 지워요' : `고른 색: ${colorName(brush)}`}
          </p>
        </div>
        <div role="group" aria-label="색 고르기" className="grid grid-cols-5 gap-1">
          {COLORING_COLORS.map((index) => (
            <ColorSwatch
              key={index}
              label={colorName(index)}
              color={artColor(index)?.css}
              selected={brush === index}
              onClick={() => chooseBrush(index)}
            />
          ))}
          <ColorSwatch
            label="지우개"
            selected={brush === ERASER}
            onClick={() => chooseBrush(ERASER)}
            icon={<EraserIcon size={22} strokeWidth={2.4} />}
          />
          <button
            type="button"
            onClick={undo}
            disabled={history.length === 0}
            className="press touch-target flex h-12 w-full flex-col items-center justify-center gap-0.5 bg-surface text-ink"
          >
            <UndoIcon size={20} strokeWidth={2.6} />
            <span className="text-3xs font-extrabold leading-none">되돌리기</span>
          </button>
        </div>
      </div>
    </div>
  );
}
