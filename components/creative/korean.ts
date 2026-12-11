/**
 * Korean particles that depend on the last sound of a word: 은/는, 을/를, 이/가,
 * 과/와, 으로/로. Works for Hangul words and for numbers written in digits
 * (read as Sino-Korean: 10 "십" takes 을, 12 "십이" takes 를).
 */
type ParticlePair = '은/는' | '을/를' | '이/가' | '과/와' | '으로/로';

// Last digit read in Sino-Korean: 영 일 이 삼 사 오 육 칠 팔 구
const DIGIT_HAS_FINAL = [true, true, false, true, false, false, true, true, true, false];
// …and whether that final is ㄹ (일 칠 팔), which takes 로 rather than 으로
const DIGIT_FINAL_RIEUL = [false, true, false, false, false, false, false, true, true, false];

function finalSound(word: string): { has: boolean; rieul: boolean } {
  const last = word.trim().slice(-1);
  if (/[0-9]/.test(last)) {
    const digit = Number(last);
    // 10, 100, 1000 end in 십/백/천: 십 백 have a final, 천 has one too
    return { has: DIGIT_HAS_FINAL[digit], rieul: DIGIT_FINAL_RIEUL[digit] };
  }
  const code = last.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return { has: false, rieul: false };
  const jong = code % 28;
  return { has: jong !== 0, rieul: jong === 8 };
}

/** The particle alone: particle('조합', '은/는') → '은' */
export function particle(word: string, pair: ParticlePair): string {
  const [withFinal, withoutFinal] = pair.split('/');
  const { has, rieul } = finalSound(word);
  if (pair === '으로/로') return has && !rieul ? withFinal : withoutFinal;
  return has ? withFinal : withoutFinal;
}

/** Word plus particle: josa(12, '을/를') → '12를' */
export function josa(word: string | number, pair: ParticlePair): string {
  const text = String(word);
  return `${text}${particle(text, pair)}`;
}
