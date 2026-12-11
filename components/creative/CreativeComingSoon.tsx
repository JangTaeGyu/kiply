'use client';

import { CreativeGameId } from '@/types/creative';
import { Button } from '@/components/ui';
import { GamePlayArea, QuestionBlock } from '@/components/game';
import { GameArt } from '@/components/art';
import { BackIcon } from '@/components/icons';
import { useCreativeSession } from '@/hooks/useCreativeSession';
import { CreativeReadyScreen } from './CreativeReadyScreen';
import { IdeaHeader } from './IdeaHeader';
import { IdeaTray } from './IdeaTray';

interface CreativeComingSoonProps {
  gameId: CreativeGameId;
  howTo: string[];
}

/**
 * Stand-in for a creative game that is not built yet (Phase 2/3 replace it):
 * the real ready screen, then the play shell with a "곧 만들어요" field and a
 * way back. Nothing is saved.
 */
export function CreativeComingSoon({ gameId, howTo }: CreativeComingSoonProps) {
  const session = useCreativeSession({ gameId });

  if (session.state === 'ready') {
    return (
      <CreativeReadyScreen
        gameId={gameId}
        howTo={howTo}
        {...(session.isJudged
          ? {
              difficulty: session.difficulty,
              onDifficultyChange: session.setDifficulty,
              timed: session.timed,
              onTimedChange: session.setTimed,
            }
          : {})}
        onStart={session.start}
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <IdeaHeader title={session.game.nameKo} count={0} unit={session.headerProps.unit} />

      <QuestionBlock label={`${session.game.basedOn}의 창의력 놀이`} size="md">
        곧 만들어요
      </QuestionBlock>

      <GamePlayArea gameId={gameId}>
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
          <GameArt gameId={gameId} variant="create" size={220} />
          <p className="text-base font-extrabold break-keep">
            이 놀이는 지금 만들고 있어요. 조금만 기다려 주세요!
          </p>
          <Button variant="primary" size="md" onClick={session.reset} icon={<BackIcon size={22} strokeWidth={2.8} />}>
            준비 화면으로
          </Button>
        </div>
      </GamePlayArea>

      <IdeaTray ideas={[]} emptyHint="놀이가 열리면 아이디어가 여기에 모여요" />
    </div>
  );
}
