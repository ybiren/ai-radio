import { useState, useEffect, useRef } from 'react';
import { TagList } from './components/TagList';
import { SongList } from './components/SongList';
import { Settings } from './components/Settings';
import { Player } from './components/Player';
import { useLocalStorage } from './hooks/useLocalStorage';
import { api } from './lib/api';
import type { Language, Length, Segment, SongEntry, Style } from './lib/types';
import { trackShowGenerated } from './lib/analytics';

const DEFAULT_NEWS = ['ynet.co.il', 'haaretz.co.il'];
const DEFAULT_SONGS: SongEntry[] = [];

const LENGTH_TO_COUNT: Record<Length, number> = { short: 3, medium: 5, long: 8 };

export default function App() {
  const [newsTags, setNewsTags] = useLocalStorage<string[]>('radio_news', DEFAULT_NEWS);
  const [songTags, setSongTags] = useLocalStorage<SongEntry[]>('radio_songs', DEFAULT_SONGS);
  const [style, setStyle] = useLocalStorage<Style>('radio_style', 'energetic');
  const [language, setLanguage] = useLocalStorage<Language>('radio_language', 'hebrew');
  const [length, setLength] = useLocalStorage<Length>('radio_length', 'medium');

  const [interviewPerson, setInterviewPerson] = useLocalStorage<string>('radio_interview', '');
  const [segments, setSegments] = useState<Segment[]>([]);
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const elapsedRef = useRef<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) {
      setElapsed(0);
      elapsedRef.current = window.setInterval(() => setElapsed(s => s + 1), 1000);
    } else {
      if (elapsedRef.current) { clearInterval(elapsedRef.current); elapsedRef.current = null; }
    }
    return () => { if (elapsedRef.current) clearInterval(elapsedRef.current); };
  }, [loading]);

  const generate = async () => {
    if (!newsTags.length && !songTags.length) {
      setError('הוסף לפחות אתר חדשות או שיר');
      return;
    }
    setLoading(true);
    setError(null);
    setSegments([]);

    try {
      const now = new Date();
      const current_datetime = now.toLocaleString(language === 'hebrew' ? 'he-IL' : language === 'arabic' ? 'ar' : 'en-US', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit',
      });
      const res = await api.generateShow({
        news_sources: newsTags,
        songs: songTags.map(s => s.name),
        style,
        language,
        segment_count: LENGTH_TO_COUNT[length],
        current_datetime,
        interview_person: interviewPerson.trim(),
      });
      setSegments(res.segments);
      trackShowGenerated({
        news_sources: newsTags,
        songs: songTags.map(s => s.name),
        style,
        language,
        has_interview: !!interviewPerson.trim(),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const hasShow = segments.length > 0;

  return (
    <div className="radio-wrap">
      <header className="station-header">
        <div className="on-air">ON AIR</div>
        <div>
          <div className="station-name">Radio Agent</div>
          <div className="station-sub">סוכן מנחה חכם · powered by claude</div>
        </div>
      </header>

      <div className="help-box">
        <p>המטרה היא ליצור תוכנית אקטואליה המורכבת מקטעי חדשות ומוזיקה.</p>
        <ul>
          <li>הוסף <strong>אתרי חדשות</strong> שתוכנם ישמש לחלק האקטואלי (לפחות אתר אחד).</li>
          <li>הוסף <strong>שירים</strong> על ידי הדבקת כתובת YouTube — לדוגמה: <code>https://www.youtube.com/watch?v=09839DpTctU</code></li>
          <li>ניתן להוסיף <strong>שם אישיות מפורסמת</strong> לראיון חי בתוך השידור.</li>
        </ul>
      </div>

      <div className="main-grid">
        <TagList
          title="אתרי חדשות"
          placeholder="ynet.co.il"
          tags={newsTags}
          onAdd={t => setNewsTags(prev => [...prev, t])}
          onRemove={i => setNewsTags(prev => prev.filter((_, idx) => idx !== i))}
          variant="news"
        />
        <SongList
          songs={songTags}
          onAdd={s => setSongTags(prev => [...prev, s])}
          onRemove={i => setSongTags(prev => prev.filter((_, idx) => idx !== i))}
        />
      </div>

      <div className="panel" style={{ marginTop: '1rem' }}>
        <div className="panel-title">ראיון (אופציונלי)</div>
        <div className="input-row">
          <input
            className="tag-input"
            value={interviewPerson}
            onChange={e => setInterviewPerson(e.target.value)}
            placeholder="שם אישיות מפורסמת, למשל: איתמר בן גביר"
          />
          {interviewPerson && (
            <button className="add-btn" onClick={() => setInterviewPerson('')} title="נקה">×</button>
          )}
        </div>
      </div>

      <Settings
        style={style}
        language={language}
        length={length}
        onStyleChange={setStyle}
        onLanguageChange={setLanguage}
        onLengthChange={setLength}
      />

      <button className="broadcast-btn" onClick={generate} disabled={loading}>
        {loading ? (
          <>
            <span className="loading-wave">
              <span /><span /><span /><span /><span />
            </span>
            יוצר שידור… {String(Math.floor(elapsed / 60)).padStart(2, '0')}:{String(elapsed % 60).padStart(2, '0')}
          </>
        ) : (
          <><span>{hasShow ? '↺' : '▶'}</span> {hasShow ? 'צור תוכנית חדשה' : 'צור תוכנית שידור'}</>
        )}
      </button>

      {error && <div className="error-msg">שגיאה: {error}</div>}

      {hasShow && (
        <div className="output-panel visible">
          <Player
            segments={segments}
            language={language}
            songUrls={songTags.map(s => s.url)}
            onReset={() => setSegments([])}
          />
        </div>
      )}
    </div>
  );
}
