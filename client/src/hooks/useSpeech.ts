import { useCallback, useEffect, useRef } from 'react';
import type { Language } from '../lib/types';

const LANG_MAP: Record<Language, string> = {
  hebrew: 'he-IL',
  english: 'en-US',
  arabic: 'ar-SA',
};

function getVoicesForLang(lang: string): SpeechSynthesisVoice[] {
  return window.speechSynthesis.getVoices().filter(v => v.lang.startsWith(lang.split('-')[0]));
}

export function useSpeech() {
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const speak = useCallback((text: string, language: Language, onEnd?: () => void, voiceIndex = 0) => {
    if (!window.speechSynthesis) {
      setTimeout(() => onEnd?.(), 6000);
      return;
    }
    window.speechSynthesis.cancel();

    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANG_MAP[language];
    u.rate = 1.0;

    const voices = getVoicesForLang(LANG_MAP[language]);
    if (voices[voiceIndex]) u.voice = voices[voiceIndex];

    u.onend = () => onEnd?.();
    u.onerror = () => onEnd?.();
    utteranceRef.current = u;
    window.speechSynthesis.speak(u);
  }, []);

  const cancel = useCallback(() => {
    if (utteranceRef.current) {
      utteranceRef.current.onend = null;
      utteranceRef.current.onerror = null;
      utteranceRef.current = null;
    }
    window.speechSynthesis?.cancel();
  }, []);

  const pause = useCallback(() => {
    window.speechSynthesis?.pause();
  }, []);

  const resume = useCallback(() => {
    window.speechSynthesis?.resume();
  }, []);

  useEffect(() => cancel, [cancel]);

  return { speak, cancel, pause, resume };
}
