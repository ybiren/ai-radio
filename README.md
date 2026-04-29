# 📻 Radio Agent — Pro

AI-powered radio DJ that reads live news, introduces songs, and plays them via YouTube.

**Architecture:** React + Vite client (Vercel) ↔ FastAPI server (Hostinger VPS) ↔ Anthropic Claude API.

```
radio-agent-pro/
├── client/      React + Vite + TypeScript frontend
└── server/      FastAPI backend (proxies Anthropic API)
```

---

## 🛠️ Local development

### 1. Server (FastAPI)

```bash
cd server
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env                # then edit .env and add your Anthropic key
uvicorn app.main:app --reload --port 8000
```

Server runs at `http://localhost:8000`. Health check: `GET /api/health`.

### 2. Client (React)

```bash
cd client
npm install
cp .env.example .env                # VITE_API_URL=http://localhost:8000
npm run dev
```

Client runs at `http://localhost:5173`.

---

## 🚀 Production deployment

### Client → Vercel

1. Push this repo to GitHub
2. Import into Vercel, set **root directory** to `client/`
3. Add env var: `VITE_API_URL=https://api.yourdomain.com`
4. Deploy

### Server → Hostinger VPS

```bash
# On your VPS (as root or sudo):
apt update && apt install -y python3.11 python3.11-venv nginx certbot python3-certbot-nginx git

# Clone the repo
mkdir -p /var/www
cd /var/www
git clone <your-repo-url> radio-agent
cd radio-agent/server

# Setup Python env
python3.11 -m venv .venv
.venv/bin/pip install -r requirements.txt

# Configure environment
cp .env.example .env
nano .env                           # add ANTHROPIC_API_KEY + CORS_ORIGINS with your Vercel URL

# Install systemd service
cp radio-agent.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now radio-agent

# Setup Nginx reverse proxy
cp nginx.conf /etc/nginx/sites-available/radio-agent
# edit the server_name in the file to match your domain
ln -s /etc/nginx/sites-available/radio-agent /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx

# Get SSL cert
certbot --nginx -d api.yourdomain.com
```

**Important:** In `server/.env`, set `CORS_ORIGINS=["https://your-app.vercel.app"]` with your real Vercel URL.

### Updating in production

```bash
cd /var/www/radio-agent
git pull
cd server
.venv/bin/pip install -r requirements.txt
systemctl restart radio-agent
```

Client auto-deploys on every push to `main` via Vercel.

---

## 🔑 API

All endpoints are POST `application/json`.

### `POST /api/generate-show`

```json
{
  "news_sources": ["ynet.co.il"],
  "songs": ["עידן רייכל - פגישה לאין קץ"],
  "style": "energetic",
  "language": "hebrew",
  "segment_count": 5
}
```

Returns `{ "segments": [{ "type": "talk" | "music", ... }] }`.

### `POST /api/find-youtube`

```json
{ "query": "עידן רייכל - פגישה לאין קץ" }
```

Returns `{ "video_id": "abc123XYZ01" | null }`.

### `GET /api/health`

Returns `{ "status": "ok" }`.

---

## 📝 Notes

- **Browser TTS** uses the system's built-in voices. On macOS, install Hebrew voices via System Settings → Accessibility → Spoken Content → System Voices.
- **YouTube autoplay** requires user interaction first on most browsers. Click "Play" or the iframe once after generation.
- **Song timeout** is 4 minutes per track. Adjust `SONG_TIMEOUT_MS` in `client/src/components/Player.tsx`.
- **CORS** — the server whitelists origins from the `CORS_ORIGINS` env var. Add your Vercel URL there before going live.

---

## 🧩 Swap out components

| Layer | Default | Alternative |
|---|---|---|
| Framework | React + Vite | Next.js, Angular, Svelte |
| TTS | Browser speechSynthesis | ElevenLabs, OpenAI TTS, Google Cloud TTS |
| Music | YouTube embed | Spotify Web Playback SDK, SoundCloud |
| Search | Claude web search | YouTube Data API, Perplexity |
