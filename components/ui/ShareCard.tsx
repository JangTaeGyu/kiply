'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
  shared: '친구에게 공유했어요! 🎉',
  copied: '링크를 복사했어요! 📋',
  logged: '복사가 막혔어요 — 주소창의 링크를 직접 복사해 주세요',
  // Dismissing the sheet isn't a failure, so it leaves no trace.
  cancelled: '',
};

export function ShareCard() {
  const { playSound } = useSound();
  const [message, setMessage] = useState('');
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

  const say = useCallback((text: string) => {
    if (messageTimer.current) clearTimeout(messageTimer.current);
    setMessage(text);
    if (text) {
      messageTimer.current = setTimeout(() => setMessage(''), MESSAGE_MS);
    }
  }, []);

  const handleCopy = useCallback(async () => {
    playSound('click');
    say(RESULT_MESSAGE[await copyLink()]);
  }, [playSound, say]);

  /**
   * Not `async`, and the sound plays after. `shareLink()` has to be reached
   * within the tap's transient activation or the OS sheet never opens.
   */
  const handleShare = useCallback(() => {
    void shareLink().then((outcome) => {
      if (outcome !== 'cancelled') playSound('click');
      say(RESULT_MESSAGE[outcome]);
    });
  }, [playSound, say]);

  return (
    <div className="sticker p-5">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4 px-1">
        <span className="text-3xl leading-none" aria-hidden="true">
          💌
        </span>
        <div>
          <h2 className="text-lg text-ink">친구에게 알려주기</h2>
          <p className="text-sm text-ink-soft">같이 놀 친구에게 {SITE_NAME}를 보내보세요</p>
        </div>
      </div>

      {/* Copy / OS share sheet */}
      <div className="flex gap-2">
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={handleCopy}
          className="flex-1 touch-target inline-flex items-center justify-center gap-2 px-4 py-3
                     rounded-[var(--radius-btn)] bg-paper-raised border-2 border-line
                     text-sm font-bold text-ink transition-colors hover:border-primary"
        >
          <span className="text-lg" aria-hidden="true">
            🔗
          </span>
          링크 복사
        </motion.button>

        {canUseShareSheet && (
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={handleShare}
            className="flex-1 touch-target inline-flex items-center justify-center gap-2 px-4 py-3
                       rounded-[var(--radius-btn)] bg-primary border-2 border-primary-deep
                       text-sm font-bold text-ink transition-colors"
          >
            <span className="text-lg" aria-hidden="true">
              📤
            </span>
            공유하기
          </motion.button>
        )}
      </div>

      {/* Status line — reserves its height so the card doesn't jump */}
      <div className="mt-3 min-h-[20px] text-center" aria-live="polite">
        <AnimatePresence mode="wait">
          {message && (
            <motion.p
              key={message}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-xs font-bold text-primary-deep"
            >
              {message}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
