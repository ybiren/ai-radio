import { useState, type KeyboardEvent } from 'react';
import type { SongEntry } from '../lib/types';

interface SongListProps {
  songs: SongEntry[];
  onAdd: (song: SongEntry) => void;
  onRemove: (idx: number) => void;
}

async function fetchTitle(url: string): Promise<string> {
  try {
    const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`);
    if (res.ok) {
      const data = await res.json();
      return data.title ?? url;
    }
  } catch {
    // fall through
  }
  return url;
}

export function SongList({ songs, onAdd, onRemove }: SongListProps) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAdd = async () => {
    const u = url.trim();
    if (!u) return;
    setLoading(true);
    const name = await fetchTitle(u);
    onAdd({ name, url: u });
    setUrl('');
    setLoading(false);
  };

  const handleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleAdd();
  };

  return (
    <div className="panel">
      <div className="panel-title">שירים</div>
      <div className="input-row">
        <input
          className="tag-input"
          value={url}
          onChange={e => setUrl(e.target.value)}
          onKeyDown={handleKey}
          placeholder="YouTube URL"
          disabled={loading}
        />
        <button className="add-btn" onClick={handleAdd} disabled={loading}>
          {loading ? '…' : '+'}
        </button>
      </div>
      <div className="tags-list">
        {songs.map((s, i) => (
          <div key={i} className="tag song">
            <span>{s.name}</span>
            <span className="tag-x" onClick={() => onRemove(i)}>×</span>
          </div>
        ))}
      </div>
    </div>
  );
}
