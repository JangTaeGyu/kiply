'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotionConfig } from 'framer-motion';
import { CheckIcon, LinkIcon, ShareIcon } from '@/components/icons';
import { useSound } from '@/hooks';
import { copyLink, shareLink, type ShareOutcome } from '@/lib/share';
import { SITE_NAME } from '@/lib/siteMeta';

/**
 * The share card — copy the link, or hand it to the OS share sheet.
 *
 * Both paths report back in the status line below the buttons. Copying doesn't
 * change anything on screen, so without a message you can't tell a success from
 * a dead button.
 */

/** How long a result message stays up. */
const MESSAGE_MS = 2400;

const RESULT_MESSAGE: Record<ShareOutcome, string> = {
  shared: '친구에게 공유했어요!',
  copied: '링크를 복사했어요!',
  logged: '복사가 막혔어요 — 주소창의 링크를 직접 복사해 주세요',
  // Dismissing the sheet isn't a failure, so it leaves no trace.
  cancelled: '',
};

/** Outcomes that worked — the status line gets a check mark */
const SUCCEEDED: ReadonlySet<ShareOutcome> = new Set(['shared', 'copied']);

interface StatusMessage {
  text: string;
  ok: boolean;
}

const EMPTY_MESSAGE: StatusMessage = { text: '', ok: false };

// Flat blocks (spec §1): no border, shadow or radius; ink text on every block.
const BLOCK_BUTTON =
  'press touch-target inline-flex min-h-14 items-center justify-center gap-2 px-3 ' +
  'whitespace-nowrap font-display text-lg leading-none text-ink';

export function ShareCard() {
  const titleId = useId();
  const reduceMotion = useReducedMotionConfig();
  const { playSound } = useSound();
  const [message, setMessage] = useState<StatusMessage>(EMPTY_MESSAGE);
  /**
   * Resolved after mount, never during render — `navigator` doesn't exist on
   * the server, and a value that differs between the two renders is a
   * hydration mismatch. Until then the button is simply absent.
   */
  const [canUseShareSheet, setCanUseShareSheet] = useState(false);
  const messageTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setCanUseShareSheet(typeof navigator.share === 'function');
  }, []);

  useEffect(() => {
    return () => {
      if (messageTimer.current) clearTimeout(messageTimer.current);
    };
  }, []);

  const report = useCallback((outcome: ShareOutcome) => {
    if (messageTimer.current) clearTimeout(messageTimer.current);
    const text = RESULT_MESSAGE[outcome];
    setMessage({ text, ok: SUCCEEDED.has(outcome) });
    if (text) {
      messageTimer.current = setTimeout(() => setMessage(EMPTY_MESSAGE), MESSAGE_MS);
    }
  }, []);

  const handleCopy = useCallback(async () => {
    playSound('click');
    report(await copyLink());
  }, [playSound, report]);

  /**
   * Not `async`, and the sound plays after. `shareLink()` has to be reached
   * within the tap's transient activation or the OS sheet never opens.
   */
  const handleShare = useCallback(() => {
    void shareLink().then((outcome) => {
      if (outcome !== 'cancelled') playSound('click');
      report(outcome);
    });
  }, [playSound, report]);

  return (
    <section aria-labelledby={titleId} className="bg-ground px-5 pt-8 pb-4 text-ink">
      <h2 id={titleId} className="text-[22px] leading-[26px]">
        친구에게 알려주기
      </h2>
      <p className="mt-1 text-sm text-ink-soft">같이 놀 친구에게 {SITE_NAME}를 보내보세요</p>

      {/* Copy / OS share sheet */}
      <div className={`mt-4 grid gap-2 ${canUseShareSheet ? 'grid-cols-2' : 'grid-cols-1'}`}>
        <button type="button" onClick={handleCopy} className={`${BLOCK_BUTTON} bg-surface`}>
          <LinkIcon size={20} strokeWidth={2.6} />
          링크 복사
        </button>

        {canUseShareSheet && (
          <button type="button" onClick={handleShare} className={`${BLOCK_BUTTON} bg-block-yellow`}>
            <ShareIcon size={20} strokeWidth={2.6} />
            공유하기
          </button>
        )}
      </div>

      {/* Status line — reserves its height so the card doesn't jump */}
      <div className="mt-3 min-h-6" aria-live="polite">
        <AnimatePresence mode="wait">
          {message.text && (
            <motion.p
              key={message.text}
              initial={reduceMotion ? false : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1.5 text-sm font-extrabold text-ink"
            >
              {message.ok && <CheckIcon size={18} strokeWidth={2.8} className="shrink-0" />}
              {message.text}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
