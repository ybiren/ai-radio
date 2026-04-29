export type SegmentType = 'talk' | 'music' | 'interview';

export interface SongEntry {
  name: string;
  url: string;
}

export interface QA {
  q: string;
  a: string;
}

export interface Segment {
  type: SegmentType;
  text?: string;
  song?: string;
  intro?: string;
  person?: string;
  qa?: QA[];
}

export type Style = 'energetic' | 'calm' | 'humorous' | 'serious';
export type Language = 'hebrew' | 'english' | 'arabic';
export type Length = 'short' | 'medium' | 'long';

export interface GenerateShowRequest {
  news_sources: string[];
  songs: string[];
  style: Style;
  language: Language;
  segment_count: number;
  current_datetime: string;
  interview_person: string;
}

export interface GenerateShowResponse {
  segments: Segment[];
}
