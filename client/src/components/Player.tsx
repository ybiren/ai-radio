import { useCallback, useEffect, useRef, useState } from 'react';
import type { Language, Segment } from '../lib/types';
import { extractVideoId } from '../lib/youtube';
import { useSpeech } from '../hooks/useSpeech';
import { trackSongPlayed, trackInterviewStarted, trackSegmentPlay } from '../lib/analytics';

interface PlayerProps {
  segments: Segment[];
  language: Language;
  songUrls: string[];
  onReset: () => void;
}

const SONG_TIMEOUT_MS = 240_000;

export function Player({ segments, language, songUrls, onReset: _onReset }: PlayerProps) {
  const musicSegmentIndex = (upTo: number) =>
    segments.slice(0, upTo).filter(s => s.type === 'music').length;

  const [idx, setIdx] = useState(0);
  const [qaIdx, setQaIdx] = useState(0);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [speakingText, setSpeakingText] = useState('');
  const [speakerLabel, setSpeakerLabel] = useState('');
  const [timerSecs, setTimerSecs] = useState<number | null>(null);
  const clockRef = useRef<number | null>(null);

  useEffect(() => {
    setIdx(0);
    setQaIdx(0);
    setFinished(false);
    setVideoId(null);
    setSpeakingText('');
    setSpeakerLabel('');
  }, [segments]);

  const { speak, cancel, pause, resume } = useSpeech();
  const timerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopClock = useCallback(() => {
    if (clockRef.current) { clearInterval(clockRef.current); clockRef.current = null; }
    setTimerSecs(null);
  }, []);

  const startCountdown = useCallback((fromSecs: number) => {
    stopClock();
    setTimerSecs(fromSecs);
    clockRef.current = window.setInterval(() => {
      setTimerSecs(s => {
        if (s === null || s <= 1) { clearInterval(clockRef.current!); clockRef.current = null; return null; }
        return s - 1;
      });
    }, 1000);
  }, [stopClock]);

  const stopAll = useCallback(() => {
    cancelledRef.current = true;
    cancel();
    clearTimer();
    stopClock();
    setVideoId(null);
    setSpeakingText('');
    setSpeakerLabel('');
  }, [cancel, clearTimer, stopClock]);

  const advance = useCallback(() => {
    setQaIdx(0);
    setIdx(prev => {
      if (prev < segments.length - 1) return prev + 1;
      setFinished(true);
      return prev;
    });
  }, [segments.length]);

  function playQA(seg: Segment, qIndex: number) {
    const pair = seg.qa?.[qIndex];
    if (!pair) { advance(); return; }

    setSpeakerLabel('🎙 המנחה שואל');
    setSpeakingText(pair.q);
    speak(pair.q, language, () => {
      if (cancelledRef.current) return;
      setSpeakerLabel(`🎤 ${seg.person}`);
      setSpeakingText(pair.a);
      speak(pair.a, language, () => {
        if (cancelledRef.current) return;
        const next = qIndex + 1;
        if (next < (seg.qa?.length ?? 0)) {
          setQaIdx(next);
          playQA(seg, next);
        } else {
          advance();
        }
      }, 1);
    }, 0);
  }

  // Play current segment when idx changes
  useEffect(() => {
    if (finished) return;
    cancelledRef.current = false;
    const seg = segments[idx];
    if (!seg) return;

    setPaused(false);
    setVideoId(null);
    setSpeakerLabel('');

    if (seg.type === 'talk' && seg.text) {
      trackSegmentPlay('talk');
      setSpeakerLabel('🎙 המנחה מדבר');
      setSpeakingText(seg.text);
      speak(seg.text, language, () => {
        if (!cancelledRef.current) advance();
      });
    } else if (seg.type === 'music' && seg.song) {
      const intro = seg.intro ?? '';
      if (intro) {
        setSpeakerLabel('🎙 המנחה מדבר');
        setSpeakingText(intro);
        speak(intro, language, () => {
          if (cancelledRef.current) return;
          setSpeakingText('');
          setSpeakerLabel('');
          playSong();
        });
      } else {
        playSong();
      }
    } else if (seg.type === 'interview' && seg.qa?.length) {
      trackSegmentPlay('interview');
      trackInterviewStarted(seg.person ?? '');
      setQaIdx(0);
      const announcement = `אנחנו מעלים לשידור את ${seg.person}`;
      setSpeakerLabel('🎙 המנחה מדבר');
      setSpeakingText(announcement);
      speak(announcement, language, () => {
        if (cancelledRef.current) return;
        playQA(seg, 0);
      });
    }

    return () => {
      cancel();
      clearTimer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, segments, finished]);

  function playSong() {
    trackSegmentPlay('music');
    const musicIdx = musicSegmentIndex(idx);
    const url = songUrls[musicIdx % songUrls.length];
    const id = url ? extractVideoId(url) : null;
    const seg = segments[idx];
    if (url) trackSongPlayed(seg?.song ?? '', url);
    setVideoId(id);

    if (id) {
      startCountdown(SONG_TIMEOUT_MS / 1000);
      timerRef.current = window.setTimeout(() => {
        if (!cancelledRef.current) advance();
      }, SONG_TIMEOUT_MS);
    }
  }

  const togglePlay = () => {
    if (paused) { resume(); setPaused(false); }
    else { pause(); setPaused(true); }
  };

  const next = () => { stopAll(); advance(); };
  const prev = () => {
    if (idx === 0) return;
    stopAll();
    setIdx(i => i - 1);
  };
  const jumpTo = (i: number) => {
    if (i === idx) return;
    stopAll();
    setFinished(false);
    setIdx(i);
  };

  const seg = segments[idx];
  const segTypeLabel = seg?.type === 'talk' ? `דיבור · פלח ${idx + 1}`
    : seg?.type === 'interview' ? `ראיון · ${seg.person ?? ''}`
    : 'מוזיקה';
  const segIcon = seg?.type === 'talk' ? '🎙' : seg?.type === 'interview' ? '🎤' : '♪';

  return (
    <>
      <div className="now-playing">
        <div className={`np-indicator ${seg?.type === 'music' ? 'music' : ''}`}>
          {segIcon}
        </div>
        <div className="np-content">
          <div className="np-label">
            {finished ? 'סוף השידור' : segTypeLabel}
          </div>
          <div className="np-title">
            {finished
              ? 'תודה שהאזנתם! 📻'
              : seg?.type === 'talk'
              ? (seg.text ?? '').substring(0, 60) + ((seg.text ?? '').length > 60 ? '…' : '')
              : seg?.type === 'interview'
              ? `שאלה ${qaIdx + 1} / ${seg.qa?.length ?? 3}`
              : seg?.song || 'שיר'}
          </div>
        </div>
        {timerSecs !== null && (
          <div className="np-timer">
            {String(Math.floor(timerSecs / 60)).padStart(2, '0')}:{String(timerSecs % 60).padStart(2, '0')}
          </div>
        )}
        <div className="controls">
          <button className="ctrl-btn" onClick={prev} title="קודם">◄</button>
          <button className="ctrl-btn primary" onClick={togglePlay}>
            {paused ? '▶' : '❚❚'}
          </button>
          <button className="ctrl-btn" onClick={next} title="הבא">►</button>
        </div>
      </div>

      {seg?.type === 'music' && (
        <div className="yt-player">
          {videoId && (
            <iframe
              key={videoId}
              src={`https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`}
              allow="autoplay; encrypted-media"
              allowFullScreen
              title={seg.song}
            />
          )}
          {!videoId && !speakingText && (
            <div className="yt-placeholder">לא נמצא כתובת לשיר. לחץ הבא להמשיך ►</div>
          )}
        </div>
      )}

      {speakingText && (
        <div className="speaking-box">
          <div className="sb-label">{speakerLabel}</div>
          <div>{speakingText}</div>
        </div>
      )}

      <div className="panel-title" style={{ marginTop: '1.5rem', marginBottom: '0.5rem' }}>
        רשימת שידור
      </div>
      <div className="playlist">
        {segments.map((s, i) => (
          <div
            key={i}
            className={`segment ${i === idx ? 'active' : ''}`}
            onClick={() => jumpTo(i)}
          >
            <div className={`seg-icon ${s.type}`}>
              {s.type === 'talk' ? '🎙' : s.type === 'interview' ? '🎤' : '♪'}
            </div>
            <div className="seg-content">
              <div className="seg-type">
                {s.type === 'talk' ? `דיבור · פלח ${i + 1}`
                  : s.type === 'interview' ? `ראיון · ${s.person ?? ''}`
                  : `מוזיקה · ${s.song ?? ''}`}
              </div>
              <div className="seg-text">
                {s.type === 'talk' ? s.text
                  : s.type === 'interview' ? `${s.qa?.length ?? 0} שאלות`
                  : s.intro}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
