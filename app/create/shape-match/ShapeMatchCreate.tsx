'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { GamePlayArea, QuestionBlock } from '@/components/game';
import {
  CreativeReadyScreen,
  IdeaHeader,
  ShapeCanvas,
  ShapeOutline,
  describeShape,
  useProfileArtworks,
  useShapeCanvas,
  type MoveDirection,
} from '@/components/creative';
import { CloseIcon, createIcon } from '@/components/icons';
import { useSound } from '@/hooks';
import { useCreativeSession } from '@/hooks/useCreativeSession';
import { useCreativeStore } from '@/stores/creativeStore';
import { useActiveProfileId } from '@/lib/profileScope';
import {
  artColor,
  SHAPE_COLORS,
  SHAPE_KINDS,
  SHAPE_PROMPTS,
  type ShapeKind,
  type ShapesArtworkData,
} from '@/types/creative-content/pictures';
import { ColorSwatch } from '../color-touch/ColorSwatch';

/**
 * 도형 그림 만들기 (docs/planning/creative-mode.html §4 "07", mockup board 09).
 * Circles, triangles, squares and half circles go on a canvas; the child
 * moves, turns, resizes, recolors and layers them into a picture. The topic
 * chips only suggest; nothing is judged. "완성" saves the shapes as an
 * artwork and shows it on the result screen.
 */

const GAME_ID = 'shape-match';

const HOW_TO = [
  '도형 버튼을 누르면 캔버스 가운데에 놓여요',
  '도형을 끌어서 옮기거나, 골라서 돌리고 크기와 색을 바꿔요',
  '완성을 누르면 내 작품으로 저장돼요',
];


/* Short screens (max-height 700px, e.g. 320×568) tighten the question block
   and the tray and drop their small lines, so the canvas keeps 256px+ and
   the smallest shape stays over 48px (plan §11). */
const RotateIcon = createIcon(
  'RotateIcon',
  <path d="M20 12a8 8 0 1 1-2.34-5.66L20 8.5M20 3.5v5h-5" />
);
const PlusIcon = createIcon('PlusIcon', <path d="M12 5v14M5 12h14" />);
const MinusIcon = createIcon('MinusIcon', <path d="M5 12h14" />);
const FrontIcon = createIcon(
  'FrontIcon',
  <>
    <path d="M4 15V4h11" />
    <path d="M9 9h11v11H9z" fill="currentColor" />
  </>
);
const TrashIcon = createIcon('TrashIcon', <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />);
const ARROW_ICONS: Record<MoveDirection, ReturnType<typeof createIcon>> = {
  up: createIcon('ArrowUpIcon', <path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" />),
  down: createIcon('ArrowDownIcon', <path d="M12 5v14M5.5 12.5L12 19l6.5-6.5" />),
  left: createIcon('ArrowLeftIcon', <path d="M19 12H5M11.5 5.5L5 12l6.5 6.5" />),
  right: createIcon('ArrowRightPadIcon', <path d="M5 12h14M12.5 5.5L19 12l-6.5 6.5" />),
};
const ARROWS: { direction: MoveDirection; label: string }[] = [
  { direction: 'left', label: '왼쪽으로 옮기기' },
  { direction: 'up', label: '위로 옮기기' },
  { direction: 'down', label: '아래로 옮기기' },
  { direction: 'right', label: '오른쪽으로 옮기기' },
];

/** The ink glyph of a shape button */
function ShapeGlyph({ kind }: { kind: ShapeKind }) {
  return (
    <svg width={24} height={24} viewBox="-12 -12 24 24" aria-hidden="true">
      <ShapeOutline kind={kind} size={22} fill="var(--ink)" />
    </svg>
  );
}

/** A tool of the tray: icon and a small label in a 48px surface block */
function ToolButton({
  label,
  ariaLabel,
  icon,
  onClick,
  disabled,
  className = 'bg-surface text-ink',
  ...rest
}: {
  label?: string;
  ariaLabel?: string;
  icon: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  'aria-expanded'?: boolean;
  buttonRef?: React.Ref<HTMLButtonElement>;
}) {
  const { buttonRef, ...aria } = rest;
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      disabled={disabled}
      className={`press touch-target flex h-12 w-full min-w-0 flex-col items-center justify-center gap-0.5 ${className}`}
      {...aria}
    >
      {icon}
      {label && <span className="text-3xs font-extrabold leading-none">{label}</span>}
    </button>
  );
}

export function ShapeMatchCreate() {
  const { playSound } = useSound();
  const session = useCreativeSession({ gameId: GAME_ID });
  const canvas = useShapeCanvas();

  const [promptId, setPromptId] = useState(SHAPE_PROMPTS[0].id);
  const prompt = SHAPE_PROMPTS.find((p) => p.id === promptId) ?? SHAPE_PROMPTS[0];
  const [panel, setPanel] = useState<'tools' | 'colors'>('tools');
  const savingRef = useRef(false);
  const colorToggleRef = useRef<HTMLButtonElement>(null);
  const colorPanelRef = useRef<HTMLDivElement>(null);
  const focusToggleRef = useRef(false);
  const chipsRef = useRef<HTMLDivElement>(null);

  // Ready-screen strip: this game's pictures and all works of the profile
  const artworks = useProfileArtworks();
  const profileId = useActiveProfileId();
  const rhythms = useCreativeStore((s) => s.byProfile[profileId]?.rhythms.length ?? 0);

  // Opening the colors moves focus to the chosen one; closing them, back to the toggle
  useEffect(() => {
    if (panel === 'colors') {
      colorPanelRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
    } else if (focusToggleRef.current) {
      focusToggleRef.current = false;
      colorToggleRef.current?.focus();
    }
  }, [panel]);

  // The chosen topic chip stays in view (the row scrolls sideways)
  useEffect(() => {
    if (session.state !== 'playing') return;
    chipsRef.current
      ?.querySelector<HTMLElement>('[aria-pressed="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [session.state, promptId]);

  const count = canvas.shapes.length;
  const selected = canvas.selected;
  const colorName = artColor(canvas.color)?.name ?? '';

  const startRound = () => {
    canvas.clear();
    setPanel('tools');
    // A topic to start from; the chips change it, 자유 drops it
    const ideas = SHAPE_PROMPTS.filter((p) => p.id !== 'free');
    setPromptId(ideas[Math.floor(Math.random() * ideas.length)].id);
    savingRef.current = false;
    session.start();
  };

  const complete = () => {
    if (savingRef.current || count === 0 || session.state !== 'playing') return;
    savingRef.current = true;
    const items = canvas.items;
    const data: ShapesArtworkData = {
      kind: 'shapes',
      items,
      ...(promptId !== 'free' ? { prompt: promptId } : {}),
    };
    const saved = useCreativeStore.getState().addArtwork({ gameId: GAME_ID, data });
    session.finish({
      savedId: saved.id,
      detail: { shapes: items.length, colorsUsed: new Set(items.map((item) => item.color)).size },
    });
  };

  const closeColors = () => {
    focusToggleRef.current = colorPanelRef.current?.contains(document.activeElement) ?? false;
    setPanel('tools');
  };

  const pickColor = (index: number) => {
    canvas.setColor(index);
    playSound('click');
    closeColors();
  };

  /** Tray keys: the canvas keys (arrows, R, Delete…) act on the picked shape from any tool. */
  const onTrayKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (panel === 'colors' && event.key === 'Escape') {
      event.preventDefault();
      closeColors();
      return;
    }
    canvas.handleKey(event, false);
  };

  if (session.state === 'ready') {
    return (
      <CreativeReadyScreen
        gameId={GAME_ID}
        howTo={HOW_TO}
        onStart={startRound}
        records={[
          {
            label: '도형 그림',
            value: artworks?.filter((a) => a.gameId === GAME_ID).length,
            unit: '장',
          },
          { label: '내 작품', value: artworks ? artworks.length + rhythms : undefined, unit: '개' },
        ]}
      />
    );
  }

  // Picking a color recolors the picked shape (and sets the color of new
  // ones), so the panel says which it will change
  const status =
    panel === 'colors'
      ? selected
        ? `${describeShape(selected)}의 색을 바꿔요`
        : `새로 놓을 도형의 색: ${colorName}`
      : selected
        ? `고른 도형: ${describeShape(selected)}`
        : canvas.isFull
          ? `도형 ${canvas.max}개를 다 놓았어요`
          : count === 0
            ? '도형 버튼을 눌러 놓아요'
            : '캔버스의 도형을 눌러 골라요';

  return (
    <div className="flex flex-1 flex-col">
      <IdeaHeader
        {...session.headerProps}
        count={count}
        unit="도형"
        action={{ label: '완성', onClick: complete, disabled: count === 0 }}
      />

      <QuestionBlock
        label={<span className="[@media(max-height:700px)]:hidden">{prompt.hint}</span>}
        size="md"
        className="gap-1 py-3 [@media(max-height:700px)]:min-h-0 [@media(max-height:700px)]:gap-0 [@media(max-height:700px)]:py-1.5"
        footer={
          <div
            ref={chipsRef}
            role="group"
            aria-label="무엇을 만들까요? 주제 고르기"
            className="-mx-5 flex gap-1.5 self-stretch overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {SHAPE_PROMPTS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={p.id === promptId}
                onClick={() => {
                  setPromptId(p.id);
                  playSound('click');
                }}
                className={`press touch-target flex h-12 shrink-0 items-center px-4 font-display text-lg leading-none ${
                  p.id === promptId ? 'bg-ink text-on-dark' : 'bg-surface text-ink'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        }
      >
        <div className="text-[28px] leading-[1.1] [@media(max-height:700px)]:sr-only">{prompt.title}</div>
      </QuestionBlock>

      <GamePlayArea gameId={GAME_ID}>
        {/* Absolutely placed size container: the canvas takes the largest
            square that fits between the question block and the tray. */}
        <div className="absolute inset-0 flex items-center justify-center p-1.5 [container-type:size]">
          <ShapeCanvas
            canvas={canvas}
            label={`도형 캔버스, 주제 ${prompt.label}`}
            style={{ width: 'min(100cqw, 100cqh)', height: 'min(100cqw, 100cqh)' }}
          />
          {count === 0 && (
            <p
              aria-hidden="true"
              className="pointer-events-none absolute max-w-[220px] text-center text-sm font-extrabold leading-snug break-keep text-ink-soft"
            >
              아래 도형 버튼을 눌러 놓아 봐요. 하나라도 놓으면 완성할 수 있어요
            </p>
          )}
        </div>

        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {canvas.message}
        </div>
      </GamePlayArea>

      <div
        onKeyDown={onTrayKey}
        className="flex shrink-0 flex-col gap-1 bg-ground px-2 pt-2 pb-[calc(8px+env(safe-area-inset-bottom))] text-ink [@media(max-height:700px)]:pt-1.5 [@media(max-height:700px)]:pb-[calc(6px+env(safe-area-inset-bottom))]"
      >
        <div className="flex items-baseline justify-between gap-3 px-2 pb-0.5 [@media(max-height:700px)]:hidden">
          <h2 className="shrink-0 text-xl leading-6">
            {panel === 'tools' ? '도형 놓기' : selected ? '고른 도형 색' : '새 도형 색'}
          </h2>
          <p className="min-w-0 truncate text-xs font-extrabold">{status}</p>
        </div>

        <div role="group" aria-label="도형 놓기" className="grid grid-cols-5 gap-1">
          {SHAPE_KINDS.map(({ kind, name }) => (
            <ToolButton
              key={kind}
              label={name}
              ariaLabel={`${name} 놓기`}
              icon={<ShapeGlyph kind={kind} />}
              disabled={canvas.isFull}
              onClick={() => {
                canvas.place(kind);
                playSound('pop');
              }}
            />
          ))}
          <ToolButton
            buttonRef={colorToggleRef}
            label="색"
            ariaLabel={`색: ${colorName}`}
            aria-expanded={panel === 'colors'}
            className={panel === 'colors' ? 'on-dark bg-ink text-on-dark' : 'bg-surface text-ink'}
            icon={
              <span
                aria-hidden="true"
                className="block h-6 w-6 rounded-round"
                style={{ backgroundColor: artColor(canvas.color)?.css }}
              />
            }
            onClick={() => {
              playSound('click');
              if (panel === 'colors') closeColors();
              else setPanel('colors');
            }}
          />
        </div>

        {panel === 'colors' ? (
          <div
            ref={colorPanelRef}
            role="group"
            aria-label={selected ? `${describeShape(selected)}의 색 바꾸기` : '새 도형 색 고르기'}
            className="grid grid-cols-5 gap-1"
          >
            {SHAPE_COLORS.map((index) => (
              <ColorSwatch
                key={index}
                label={artColor(index)?.name ?? ''}
                color={artColor(index)?.css}
                selected={canvas.color === index}
                onClick={() => pickColor(index)}
              />
            ))}
            <ToolButton label="닫기" icon={<CloseIcon size={20} strokeWidth={2.6} />} onClick={closeColors} />
          </div>
        ) : (
          <>
            <div role="group" aria-label="고른 도형 바꾸기" className="grid grid-cols-5 gap-1">
              <ToolButton
                label="돌리기"
                icon={<RotateIcon size={20} strokeWidth={2.6} />}
                disabled={!selected}
                onClick={() => {
                  canvas.rotate();
                  playSound('click');
                }}
              />
              <ToolButton
                label="크게"
                icon={<PlusIcon size={20} strokeWidth={2.8} />}
                disabled={!canvas.canGrow}
                onClick={() => {
                  canvas.resize(1);
                  playSound('click');
                }}
              />
              <ToolButton
                label="작게"
                icon={<MinusIcon size={20} strokeWidth={2.8} />}
                disabled={!canvas.canShrink}
                onClick={() => {
                  canvas.resize(-1);
                  playSound('click');
                }}
              />
              <ToolButton
                label="앞으로"
                icon={<FrontIcon size={20} strokeWidth={2.4} />}
                disabled={!canvas.canForward}
                onClick={() => {
                  canvas.bringForward();
                  playSound('click');
                }}
              />
              <ToolButton
                label="지우기"
                icon={<TrashIcon size={20} strokeWidth={2.4} />}
                className="bg-block-red text-ink"
                disabled={!selected}
                onClick={() => {
                  canvas.remove();
                  playSound('click');
                }}
              />
            </div>
            <div role="group" aria-label="고른 도형 옮기기" className="grid grid-cols-4 gap-1">
              {ARROWS.map(({ direction, label }) => {
                const Arrow = ARROW_ICONS[direction];
                return (
                  <ToolButton
                    key={direction}
                    ariaLabel={label}
                    icon={<Arrow size={22} strokeWidth={2.8} />}
                    disabled={!selected}
                    onClick={() => canvas.move(direction)}
                  />
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
