import { useState, type KeyboardEvent } from 'react';

interface TagListProps {
  title: string;
  placeholder: string;
  tags: string[];
  onAdd: (tag: string) => void;
  onRemove: (idx: number) => void;
  variant: 'news' | 'song';
}

export function TagList({ title, placeholder, tags, onAdd, onRemove, variant }: TagListProps) {
  const [input, setInput] = useState('');

  const handleAdd = () => {
    const v = input.trim();
    if (!v) return;
    onAdd(v);
    setInput('');
  };

  const handleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleAdd();
  };

  return (
    <div className="panel">
      <div className="panel-title">{title}</div>
      <div className="input-row">
        <input
          className="tag-input"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          placeholder={placeholder}
        />
        <button className="add-btn" onClick={handleAdd}>+</button>
      </div>
      <div className="tags-list">
        {tags.map((t, i) => (
          <div key={`${t}-${i}`} className={`tag ${variant}`}>
            {t}
            <span className="tag-x" onClick={() => onRemove(i)}>×</span>
          </div>
        ))}
      </div>
    </div>
  );
}
