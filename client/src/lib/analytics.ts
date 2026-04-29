declare function gtag(...args: unknown[]): void;

function track(event: string, params: Record<string, unknown>) {
  if (typeof gtag === 'undefined') return;
  gtag('event', event, params);
}

export function trackShowGenerated(params: {
  news_sources: string[];
  songs: string[];
  style: string;
  language: string;
  has_interview: boolean;
}) {
  track('show_generated', {
    news_sources: params.news_sources.join(', '),
    songs: params.songs.join(', '),
    style: params.style,
    language: params.language,
    has_interview: params.has_interview,
  });
}

export function trackSongPlayed(song_name: string, youtube_url: string) {
  track('song_played', { song_name, youtube_url });
}

export function trackInterviewStarted(person_name: string) {
  track('interview_started', { person_name });
}

export function trackSegmentPlay(segment_type: string) {
  track('segment_play', { segment_type });
}
