'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { GamePlayArea, QuestionBlock, type PlayFlash } from '@/components/game';
import { CreativeReadyScreen, IdeaHeader, IdeaTray, josa } from '@/components/creative';
import { CheckIcon, CloseIcon } from '@/components/icons';
import { useGameEffects, useSound } from '@/hooks';
import { useCreativeSession } from '@/hooks/useCreativeSession';
import { PAIR_REASON_FAMILIES, type PairCard } from '@/types/creative-content/pairs';
import { MemoryCard } from '@/app/games/memory-match/MemoryCard';
import {
  dealBoard,
  pairKey,
  pairLabel,
  pairSpoken,
  reasonChoices,
  reasonText,
  validReasons,
  type PairReason,
} from './pairLogic';

/**
 * 나만의 짝꿍 (docs/planning/creative-mode.html §4 "02", mockup board 04).
 * Nine face-up cards; the child picks two and then why they go together.
 * The same two cards with a different reason are a different idea
 * (🍎 🍌: 같은 종류 / 같이 먹어요). A reason that does not fit is never
 * wrong, just "다른 이유를 찾아볼까?". "새 카드" deals a fresh board and
 * keeps the round's ideas.
 */

const GAME_ID = 'memory-match';

const HOW_TO = [
  '앞면이 보이는 카드 아홉 장 중에서 두 장을 골라요',
  '두 카드가 왜 짝인지 이유를 골라요. 이유가 맞으면 짝 하나!',
  '같은 두 장이라도 이유가 다르면 다른 짝이에요. 새 카드로 바꿔도 돼요',
];

/** Largest card side, so the board does not fill a desktop column */
const MAX_CARD = 112;

/** Short screens (320×568): a tighter question block leaves room for the board */
const COMPACT_QUESTION = '[@media(max-height:700px)]:min-h-20 [@media(max-height:700px)]:py-2';

const DEFAULT_LINE = '카드 두 장을 고르고, 왜 짝인지 이유를 골라요';

interface Message {
  text: string;
  key: number;
}

export function MemoryMatchCreate() {
  const { playSound } = useSound();
  const effects = useGameEffects();

  const session = useCreativeSession({
    gameId: GAME_ID,
    methodLabels: PAIR_REASON_FAMILIES,
    countUnit: '짝',
  });

  const [cards, setCards] = useState<PairCard[]>([]);
  const [faceUp, setFaceUp] = useState(true);
  const [boardKey, setBoardKey] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [choices, setChoices] = useState<PairReason[]>([]);
  const [pressed, setPressed] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState<string[]>([]);
  const [message, setMessage] = useState<Message | null>(null);
  const [flash, setFlash] = useState<PlayFlash>(null);
  const [announce, setAnnounce] = useState('');

  const lockedRef = useRef(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const lastCardRef = useRef<HTMLButtonElement | null>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const dealRowRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const later = useCallback((fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      fn();
    }, ms);
    timersRef.current.add(timer);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, []);

  const say = useCallback((text: string, spoken = true) => {
    setMessage({ text, key: Date.now() });
    if (spoken) setAnnounce(text);
  }, []);

  const cardOf = (id: string) => cards.find((card) => card.id === id);
  const panelOpen = picked.length === 2 && choices.length > 0;

  /** Reason ids this round already has for the two cards */
  const foundFor = useCallback(
    (a: PairCard, b: PairCard) =>
      new Set(
        session.ideas
          .filter((idea) => idea.key.startsWith(`${[a.id, b.id].sort().join('+')}:`))
          .map((idea) => idea.key.split(':')[1])
      ),
    [session.ideas]
  );

  const startRound = () => {
    setCards(dealBoard());
    setBoardKey((k) => k + 1);
    setFaceUp(true);
    setPicked([]);
    setChoices([]);
    setPressed(null);
    setCelebrate([]);
    setMessage(null);
    setFlash(null);
    setAnnounce('');
    lockedRef.current = false;
    session.start();
  };

  const closePanel = useCallback(() => {
    setPicked([]);
    setChoices([]);
    setPressed(null);
    // Back to the board if the focus was in the panel
    if (panelRef.current?.contains(document.activeElement)) lastCardRef.current?.focus();
  }, []);

  /** Two cards are up: offer the reasons, or say gently that these two share nothing. */
  const openPair = useCallback(
    (a: PairCard, b: PairCard) => {
      const next = reasonChoices(a, b, Math.random, foundFor(a, b));
      if (next.length === 0) {
        setChoices([]);
        say('두 카드의 같은 점을 찾기 어려워요. 다른 카드를 골라 볼까?');
        lockedRef.current = true;
        later(() => {
          setPicked([a.id]);
          lockedRef.current = false;
        }, 900);
        return;
      }
      setChoices(next);
      setPressed(null);
      say(`${josa(a.name, '과/와')} ${b.name}, 왜 짝일까? 이유를 골라요`);
    },
    [foundFor, say, later]
  );

  const handleCard = (card: PairCard, element: HTMLButtonElement) => {
    if (session.state !== 'playing' || lockedRef.current || !faceUp) return;
    lastCardRef.current = element;

    if (picked.includes(card.id)) {
      playSound('click');
      const rest = picked.filter((id) => id !== card.id);
      setPicked(rest);
      setChoices([]);
      setPressed(null);
      say(rest.length === 1 ? '한 장 더 골라요' : DEFAULT_LINE, false);
      return;
    }

    playSound('pop');
    // A third card takes the place of the second
    const next = picked.length === 0 ? [card.id] : [picked[0], card.id];
    setPicked(next);
    if (next.length === 1) {
      setChoices([]);
      say(`${card.name} · 한 장 더 골라요`);
      return;
    }
    const first = cardOf(next[0]);
    if (first) openPair(first, card);
  };

  const handleReason = (reason: PairReason, element: HTMLButtonElement) => {
    if (session.state !== 'playing' || lockedRef.current || picked.length !== 2) return;
    const [a, b] = picked.map(cardOf);
    if (!a || !b) return;

    const fits = validReasons(a, b).some((r) => r.id === reason.id);
    setPressed(reason.id);
    if (!fits) {
      playSound('click');
      say(`${reasonText(reason)}? 다른 이유를 찾아볼까?`);
      later(() => setPressed((current) => (current === reason.id ? null : current)), 500);
      return;
    }

    const key = pairKey(a, b, reason);
    const label = pairLabel(a, b, reason);
    const result = session.submitIdea(key, label, reason.family);
    if (result.duplicate) {
      say('이미 찾은 짝이에요. 다른 이유도 있을까?');
      later(() => setPressed((current) => (current === reason.id ? null : current)), 500);
      return;
    }
    if (!result.accepted) return;

    // Accepted: the two cards turn green with a check, the tray takes the chip
    const rect = element.getBoundingClientRect();
    effects.burst(rect.left + rect.width / 2, rect.top, '#FFC83D');
    lockedRef.current = true;
    setCelebrate([a.id, b.id]);
    setFlash('correct');
    say(`${result.isNew ? '새 짝꿍!' : '찾았다!'} ${label}`, false);
    closePanel();
    later(() => {
      setCelebrate([]);
      setFlash(null);
      lockedRef.current = false;
      setMessage({ text: '다른 두 장도 골라 볼까? 같은 두 장도 이유가 다르면 또 짝이에요', key: Date.now() });
    }, 900);
  };

  const dealAgain = () => {
    if (session.state !== 'playing' || lockedRef.current) return;
    playSound('click');
    lockedRef.current = true;
    setPicked([]);
    setChoices([]);
    setFaceUp(false);
    // The cards turn over, the new ones come up (an instant swap under reduced motion)
    later(() => {
      setCards(dealBoard());
      setBoardKey((k) => k + 1);
      setFaceUp(true);
      lockedRef.current = false;
      say('새 카드가 나왔어요');
    }, effects.reducedMotion ? 0 : 320);
  };

  // Escape lets the two cards go
  useEffect(() => {
    if (session.state !== 'playing' || picked.length === 0) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || lockedRef.current) return;
      closePanel();
      say(DEFAULT_LINE, false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session.state, picked.length, closePanel, say]);

  // The covered tray and "새 카드" row are out of reach (React 18 has no inert prop)
  useEffect(() => {
    if (trayRef.current) trayRef.current.inert = panelOpen;
    if (dealRowRef.current) dealRowRef.current.inert = panelOpen;
  }, [panelOpen]);

  // Keyboard users land on the first reason when the panel opens
  useEffect(() => {
    if (!panelOpen) return;
    const first = panelRef.current?.querySelector<HTMLButtonElement>('button[data-reason]');
    if (first && document.activeElement instanceof HTMLButtonElement && document.activeElement.matches(':focus-visible')) {
      first.focus();
    }
  }, [panelOpen, choices]);

  if (session.state === 'ready') {
    return (
      <CreativeReadyScreen
        gameId={GAME_ID}
        timed={session.timed}
        onTimedChange={session.setTimed}
        howTo={HOW_TO}
        onStart={startRound}
      />
    );
  }

  const [pickA, pickB] = picked.map(cardOf);
  const foundNow = pickA && pickB ? foundFor(pickA, pickB) : new Set<string>();

  // Card side: the largest square that fits the board both ways (container
  // units of the absolutely placed board box; padding excluded)
  const gap = 'clamp(6px, 2.5cqw, 12px)';
  const cardSide = `min((100cqw - 2 * ${gap}) / 3, (100cqh - 2 * ${gap}) / 3, ${MAX_CARD}px)`;

  return (
    <div className="relative flex flex-1 flex-col">
      <IdeaHeader
        {...session.headerProps}
        action={session.timed ? undefined : { label: '끝내기', onClick: () => session.finish() }}
      />

      <QuestionBlock
        size="md"
        className={COMPACT_QUESTION}
        footer={
          <p key={message?.key} className="min-h-4 text-xs font-extrabold leading-4 break-keep">
            {message?.text ?? DEFAULT_LINE}
          </p>
        }
      >
        <div className="text-[clamp(26px,8vw,32px)] leading-[1.1]">두 카드는 왜 짝일까?</div>
      </QuestionBlock>

      <GamePlayArea gameId={GAME_ID} flash={flash}>
        <div className="relative min-h-0 flex-1">
          <div className="absolute inset-0 flex items-center justify-center px-4 pt-4 pb-3 [container-type:size]">
            <div
              key={boardKey}
              className="grid"
              style={{
                gap,
                gridTemplateColumns: `repeat(3, ${cardSide})`,
                gridTemplateRows: `repeat(3, ${cardSide})`,
              }}
            >
              {cards.map((card) => (
                <MemoryCard
                  key={card.id}
                  emoji={card.emoji}
                  label={`${card.name} 카드`}
                  faceUp={faceUp}
                  selected={picked.includes(card.id)}
                  matched={celebrate.includes(card.id)}
                  missed={false}
                  disabled={!faceUp}
                  reducedMotion={effects.reducedMotion}
                  onFlip={(element) => handleCard(card, element)}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Room the reason panel covers while it is open */}
        <div ref={dealRowRef} className="flex h-[76px] shrink-0 items-center gap-3 px-4 pb-3">
          <p className="min-w-0 flex-1 text-xs font-extrabold leading-4 break-keep">
            이유가 다르면 다른 짝이에요
          </p>
          <button
            type="button"
            onClick={dealAgain}
            className="press touch-target flex h-12 shrink-0 items-center bg-surface px-4 font-display text-xl leading-none text-ink"
          >
            새 카드
          </button>
        </div>

        <div className="sr-only" aria-live="polite">
          {announce}
        </div>
      </GamePlayArea>

      {/* The tray stays mounted under the panel so its announcements keep working */}
      <div ref={trayRef} className="flex flex-col">
        <IdeaTray
          ideas={session.ideas}
          title="내 짝꿍"
          noun="짝"
          emptyHint="찾은 짝이 여기에 모여요"
          describe={(idea) => pairSpoken(idea.key)}
        />
      </div>

      {panelOpen && pickA && pickB && (
        <section
          ref={panelRef}
          aria-label="이유 고르기"
          className="absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2 bg-ground px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] text-ink"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl leading-6">이유 고르기</h2>
            <div className="flex items-center gap-2">
              <p className="text-sm font-extrabold" aria-hidden="true">
                {pickA.emoji} + {pickB.emoji}
              </p>
              <button
                type="button"
                onClick={() => {
                  closePanel();
                  say(DEFAULT_LINE, false);
                }}
                aria-label="카드 다시 고르기"
                className="press touch-target -my-2 -mr-2 flex h-12 w-12 items-center justify-center"
              >
                <CloseIcon size={20} strokeWidth={3} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {choices.map((reason) => {
              const done = foundNow.has(reason.id);
              const active = pressed === reason.id || done;
              return (
                <button
                  key={reason.id}
                  type="button"
                  data-reason
                  aria-label={done ? `${reasonText(reason)}, 찾은 이유` : reasonText(reason)}
                  onClick={(event) => handleReason(reason, event.currentTarget)}
                  className={`press relative flex h-[52px] flex-col items-center justify-center px-2 text-center ${
                    active ? 'on-dark bg-ink text-on-dark' : 'bg-surface text-ink'
                  }`}
                >
                  <div className="font-display text-[17px] leading-tight break-keep">{reason.title}</div>
                  {reason.detail && (
                    <div className="text-2xs font-extrabold leading-tight">{reason.detail}</div>
                  )}
                  {done && (
                    <div className="absolute right-0 top-0 flex h-5 w-5 items-center justify-center bg-block-yellow text-ink">
                      <CheckIcon size={14} strokeWidth={3.4} />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
