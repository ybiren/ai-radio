import type { GenerateShowRequest, GenerateShowResponse } from './types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`${res.status}: ${err}`);
  }
  return res.json();
}

export const api = {
  generateShow: (req: GenerateShowRequest) =>
    post<GenerateShowResponse>('/api/generate-show', req),
};
