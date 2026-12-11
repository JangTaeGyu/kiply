'use client';

import { useState, useEffect, useId } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui';
import { LockIcon } from '@/components/icons';

interface ParentLockProps {
  onUnlock: () => void;
}

const generateMathProblem = (): { question: string; answer: number } => {
  const a = Math.floor(Math.random() * 10) + 10; // 10-19
  const b = Math.floor(Math.random() * 10) + 5;  // 5-14
  const operations = ['+', '-', '*'] as const;
  const op = operations[Math.floor(Math.random() * operations.length)];

  let answer: number;
  let question: string;

  switch (op) {
    case '+':
      answer = a + b;
      question = `${a} + ${b}`;
      break;
    case '-':
      answer = a - b;
      question = `${a} - ${b}`;
      break;
    case '*':
      const smallA = Math.floor(Math.random() * 5) + 3; // 3-7
      const smallB = Math.floor(Math.random() * 5) + 2; // 2-6
      answer = smallA * smallB;
      question = `${smallA} × ${smallB}`;
      break;
  }

  return { question: question!, answer: answer! };
};

export function ParentLock({ onUnlock }: ParentLockProps) {
  const [problem, setProblem] = useState<{ question: string; answer: number } | null>(null);
  const [input, setInput] = useState('');
  const [error, setError] = useState(false);
  const titleId = useId();
  const inputId = useId();

  useEffect(() => {
    setProblem(generateMathProblem());
  }, []);

  const handleSubmit = () => {
    if (!problem) return;

    if (parseInt(input) === problem.answer) {
      onUnlock();
    } else {
      setError(true);
      setInput('');
      setProblem(generateMathProblem());
      setTimeout(() => setError(false), 1000);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmit();
    }
  };

  if (!problem) return null;

  return (
    <section aria-labelledby={titleId} className="flex flex-1 flex-col bg-ground px-5 pt-8 pb-10">
      <div className="mx-auto w-full max-w-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-round bg-ink text-on-dark">
            <LockIcon size={24} strokeWidth={2.6} />
          </div>
          <h2 id={titleId} className="text-[28px] leading-tight text-ink">
            학부모 전용
          </h2>
        </div>
        <p className="mt-3 text-base text-ink-soft">아래 문제를 풀어서 잠금을 해제하세요</p>

        {/* The question is re-rolled after a wrong answer — announce it */}
        <div
          aria-live="polite"
          className="mt-8 font-display text-[clamp(48px,15vw,64px)] leading-none text-ink tabular-nums"
        >
          {problem.question} = ?
        </div>

        <motion.div className="mt-8" animate={error ? { x: [-10, 10, -10, 10, 0] } : {}}>
          <label htmlFor={inputId} className="sr-only">
            답
          </label>
          <input
            id={inputId}
            type="number"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="답을 입력하세요"
            aria-invalid={error}
            className={`h-16 w-full [appearance:textfield] px-4 text-center font-display text-[32px] text-ink tabular-nums transition-colors [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none placeholder:font-sans placeholder:text-lg placeholder:font-bold ${
              error ? 'bg-block-red placeholder:text-ink' : 'bg-surface placeholder:text-ink-soft'
            }`}
            autoFocus
          />
        </motion.div>

        <Button onClick={handleSubmit} size="lg" fullWidth className="mt-3">
          확인
        </Button>

        <p className="mt-8 text-sm leading-relaxed text-ink-soft">
          이 화면은 아이가 쉽게 접근하지 못하도록
          <br />
          간단한 수학 문제로 보호되고 있어요
        </p>
      </div>
    </section>
  );
}
