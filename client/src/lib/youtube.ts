export function extractVideoId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1).split('?')[0];
    if (u.hostname.includes('youtube.com')) return u.searchParams.get('v');
  } catch {
    // not a URL
  }
  const match = url.match(/[a-zA-Z0-9_-]{11}/);
  return match ? match[0] : null;
}
