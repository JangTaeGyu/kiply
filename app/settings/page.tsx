'use client';

import { useId, type ReactNode } from 'react';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { AccessibilityToggle } from '@/components/accessibility';
import { PageHeader } from '@/components/ui';
import { BulbIcon } from '@/components/icons';
import { useSound } from '@/hooks';
import { ColorMode, BalloonSize, BalloonSpeed } from '@/types/accessibility';

/** A titled stack of white rows, split by thin strips of ground */
function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-[22px] leading-[26px] text-ink">
        {title}
      </h2>
      <div className="mt-3 flex flex-col gap-[3px]">{children}</div>
    </section>
  );
}

/** Small shape drawn above an option label: one circle of `size` px, or `dots` dots */
type Marker = { size: number } | { dots: number };

interface Option<T extends string> {
  value: T;
  label: string;
  marker?: Marker;
}

/** Ink shapes on a cream chip, yellow on the selected ink chip */
function OptionMarker({ marker, selected }: { marker: Marker; selected: boolean }) {
  const fill = selected ? 'bg-block-yellow' : 'bg-ink';
  return (
    <div className="flex h-5 items-center gap-1" aria-hidden="true">
      {'size' in marker ? (
        <div className={`rounded-round ${fill}`} style={{ width: marker.size, height: marker.size }} />
      ) : (
        Array.from({ length: marker.dots }, (_, i) => (
          <div key={i} className={`h-2.5 w-2.5 rounded-round ${fill}`} />
        ))
      )}
    </div>
  );
}

/** White row with a three-way flat chip selector (selected = ink block) */
function OptionRow<T extends string>({
  title,
  description,
  options,
  value,
  onChange,
}: {
  title: string;
  description: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div className="bg-surface px-4 py-4 text-ink">
      <h3 id={id} className="text-lg leading-tight">
        {title}
      </h3>
      <p className="mt-1 text-sm text-ink-soft">{description}</p>
      <div role="group" aria-labelledby={id} className="mt-3 grid grid-cols-3 gap-2">
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
              className={`press touch-target flex min-h-14 flex-col items-center justify-center gap-1.5 px-1 py-2 ${
                selected ? 'bg-ink text-on-dark' : 'bg-ground text-ink'
              }`}
            >
              {option.marker && <OptionMarker marker={option.marker} selected={selected} />}
              <div className="font-display text-[17px] leading-none">{option.label}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const COLOR_MODE_OPTIONS: Option<ColorMode>[] = [
  { value: 'default', label: '기본' },
  { value: 'colorblind', label: '색맹 친화' },
  { value: 'highContrast', label: '고대비' },
];

const BALLOON_SIZE_OPTIONS: Option<BalloonSize>[] = [
  { value: 'small', label: '작게', marker: { size: 10 } },
  { value: 'medium', label: '보통', marker: { size: 15 } },
  { value: 'large', label: '크게', marker: { size: 20 } },
];

const BALLOON_SPEED_OPTIONS: Option<BalloonSpeed>[] = [
  { value: 'slow', label: '느리게', marker: { dots: 1 } },
  { value: 'normal', label: '보통', marker: { dots: 2 } },
  { value: 'fast', label: '빠르게', marker: { dots: 3 } },
];

const HELP_ITEMS: { term: string; text: string }[] = [
  { term: '효과음', text: '풍선 터뜨리기, 정답/오답 소리를 들을 수 있어요' },
  { term: '음성 안내', text: '정답/오답 시 음성 피드백을 들을 수 있어요' },
  { term: '색상 모드', text: '색각 특성에 맞게 풍선 색상을 변경해요' },
  { term: '풍선 크기', text: '풍선을 더 크게 또는 작게 조절해요' },
  { term: '풍선 속도', text: '풍선이 올라오는 속도를 조절해요' },
  { term: '키보드 조작', text: '1~5 숫자키로 풍선을 선택할 수 있어요' },
];

export default function SettingsPage() {
  const { playSound } = useSound();
  const volumeId = useId();
  const {
    settings,
    _hasHydrated,
    toggleVoice,
    toggleHighContrast,
    toggleLargeText,
    toggleReducedMotion,
    toggleEnlargedTouchArea,
    toggleKeyboardEnabled,
    setColorMode,
    setBalloonSize,
    setBalloonSpeed,
  } = useAccessibilityStore();

  const {
    soundEnabled,
    soundVolume,
    toggleSound,
    setSoundVolume,
  } = useSettingsStore();

  // Settings is reached from 나, so its back button returns there
  const header = (
    <PageHeader tone="lavender" title="설정" subtitle="더 편하게 게임을 즐기세요" backHref="/profile" />
  );

  if (!_hasHydrated) {
    return (
      <div className="flex flex-1 flex-col">
        {header}
        <div aria-busy="true" className="flex-1" />
      </div>
    );
  }

  const handleSoundToggle = () => {
    toggleSound();
    if (!soundEnabled) {
      // Play a test sound when enabling
      setTimeout(() => playSound('click'), 100);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const volume = parseFloat(e.target.value);
    setSoundVolume(volume);
    playSound('click');
  };

  const volumeText = `${Math.round(soundVolume * 100)}%`;

  return (
    <div className="flex flex-1 flex-col">
      {header}

      <div className="flex-1 space-y-8 px-5 pt-6 pb-8">
        {/* Sound Settings Section */}
        <SettingsGroup title="사운드 설정">
          <AccessibilityToggle
            label="효과음"
            description="게임 효과음을 재생해요"
            enabled={soundEnabled}
            onToggle={handleSoundToggle}
          />

          {soundEnabled && (
            <div className="bg-surface px-4 pt-4 pb-1 text-ink">
              <div className="flex items-center justify-between">
                <label htmlFor={volumeId} className="font-display text-lg leading-tight">
                  볼륨
                </label>
                <div className="font-display text-lg leading-none tabular-nums">{volumeText}</div>
              </div>
              {/* Flat slider: square ink track, round yellow thumb, 48px tall hit area */}
              <input
                id={volumeId}
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={soundVolume}
                onChange={handleVolumeChange}
                aria-valuetext={volumeText}
                className="mt-1 h-12 w-full cursor-pointer appearance-none bg-transparent
                  [&::-webkit-slider-runnable-track]:h-3 [&::-webkit-slider-runnable-track]:bg-ink
                  [&::-webkit-slider-thumb]:-mt-2.5 [&::-webkit-slider-thumb]:h-8 [&::-webkit-slider-thumb]:w-8
                  [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-round
                  [&::-webkit-slider-thumb]:bg-block-yellow
                  [&::-moz-range-track]:h-3 [&::-moz-range-track]:bg-ink
                  [&::-moz-range-thumb]:h-8 [&::-moz-range-thumb]:w-8 [&::-moz-range-thumb]:rounded-round
                  [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-block-yellow"
              />
            </div>
          )}
        </SettingsGroup>

        {/* Accessibility Settings Section */}
        <SettingsGroup title="접근성 설정">
          <AccessibilityToggle
            label="음성 안내"
            description="게임 진행 시 음성으로 안내해요"
            enabled={settings.voiceEnabled}
            onToggle={toggleVoice}
          />
          <AccessibilityToggle
            label="고대비 모드"
            description="색상 대비를 높여 더 잘 보여요"
            enabled={settings.highContrast}
            onToggle={toggleHighContrast}
          />
          <AccessibilityToggle
            label="큰 글씨"
            description="글자 크기를 크게 해요"
            enabled={settings.largeText}
            onToggle={toggleLargeText}
          />
          <AccessibilityToggle
            label="애니메이션 줄이기"
            description="움직임을 줄여 편안하게 해요"
            enabled={settings.reducedMotion}
            onToggle={toggleReducedMotion}
          />
        </SettingsGroup>

        {/* Game Accessibility Settings Section */}
        <SettingsGroup title="게임 접근성 설정">
          <OptionRow
            title="색상 모드"
            description="색각 특성에 맞게 색상을 조정해요"
            options={COLOR_MODE_OPTIONS}
            value={settings.colorMode}
            onChange={(value) => {
              setColorMode(value);
              playSound('click');
            }}
          />
          <OptionRow
            title="풍선 크기"
            description="풍선을 더 크게 또는 작게 해요"
            options={BALLOON_SIZE_OPTIONS}
            value={settings.balloonSize}
            onChange={(value) => {
              setBalloonSize(value);
              playSound('click');
            }}
          />
          <OptionRow
            title="풍선 속도"
            description="풍선이 떠오르는 속도를 조절해요"
            options={BALLOON_SPEED_OPTIONS}
            value={settings.balloonSpeed}
            onChange={(value) => {
              setBalloonSpeed(value);
              playSound('click');
            }}
          />
          <AccessibilityToggle
            label="터치 영역 확대"
            description="풍선 터치 영역을 더 크게 해요"
            enabled={settings.enlargedTouchArea}
            onToggle={toggleEnlargedTouchArea}
          />
          <AccessibilityToggle
            label="키보드 조작"
            description="숫자 키로 풍선을 선택할 수 있어요"
            enabled={settings.keyboardEnabled}
            onToggle={toggleKeyboardEnabled}
          />
        </SettingsGroup>

        {/* Info Section */}
        <section aria-labelledby="settings-help" className="bg-surface px-4 py-4 text-ink">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center bg-block-yellow">
              <BulbIcon size={22} strokeWidth={2.6} />
            </div>
            <h2 id="settings-help" className="text-[22px] leading-none">
              도움말
            </h2>
          </div>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed break-keep">
            {HELP_ITEMS.map((item) => (
              <li key={item.term} className="flex items-start gap-2.5">
                <span aria-hidden="true" className="mt-[0.55em] h-1.5 w-1.5 shrink-0 bg-ink" />
                <span>
                  <strong className="font-extrabold">{item.term}</strong>: {item.text}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
