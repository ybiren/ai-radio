import type { Language, Length, Style } from '../lib/types';

interface SettingsProps {
  style: Style;
  language: Language;
  length: Length;
  onStyleChange: (s: Style) => void;
  onLanguageChange: (l: Language) => void;
  onLengthChange: (l: Length) => void;
}

export function Settings({
  style,
  language,
  length,
  onStyleChange,
  onLanguageChange,
  onLengthChange,
}: SettingsProps) {
  return (
    <div className="settings-row">
      <div className="setting-box">
        <div className="setting-label">סגנון מנחה</div>
        <select value={style} onChange={e => onStyleChange(e.target.value as Style)}>
          <option value="energetic">אנרגטי ומרתק</option>
          <option value="calm">רגוע ועמוק</option>
          <option value="humorous">הומוריסטי</option>
          <option value="serious">רציני ועיתונאי</option>
        </select>
      </div>
      <div className="setting-box">
        <div className="setting-label">שפה</div>
        <select value={language} onChange={e => onLanguageChange(e.target.value as Language)}>
          <option value="hebrew">עברית</option>
          <option value="english">אנגלית</option>
          <option value="arabic">ערבית</option>
        </select>
      </div>
      <div className="setting-box">
        <div className="setting-label">אורך תוכנית</div>
        <select value={length} onChange={e => onLengthChange(e.target.value as Length)}>
          <option value="short">קצרה (3 פלחים)</option>
          <option value="medium">בינונית (5 פלחים)</option>
          <option value="long">ארוכה (8 פלחים)</option>
        </select>
      </div>
    </div>
  );
}
