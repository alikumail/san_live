# Put the SanLive YouTube player page online (GitHub Pages, free)

YouTube only plays its embedded player inside a real website. The SanLive app
opens this small page (`index.html`), and the page shows the YouTube live stream.

## 1. Publish the page (about 5 minutes)
1. Sign in at https://github.com (create a free account if you don't have one).
2. Click **+** (top right) → **New repository**.
   - Repository name: `sanlive-player`
   - Choose **Public**
   - Click **Create repository**
3. On the new repository page click **uploading an existing file**.
   Drag in `index.html` from this folder, then click **Commit changes**.
4. Go to **Settings → Pages**.
   - Source: **Deploy from a branch**
   - Branch: **main**, folder **/ (root)** → **Save**
5. After a minute the page is live at:
   `https://<your-github-username>.github.io/sanlive-player/`

Send that address to Claude, or put it in `YOUTUBE_PLAYER_PAGE` in `src/config.ts`
and rebuild the app.

## 2. Optional: always find the current live video (recommended)
News channels sometimes restart their live stream, which gives it a new video id.
The app ships with today's ids; to look them up automatically:

1. Go to https://console.cloud.google.com → create a project.
2. **APIs & Services → Library** → enable **YouTube Data API v3**.
3. **APIs & Services → Credentials → Create credentials → API key**.
4. Edit the key → **Application restrictions: Websites** → add
   `https://<your-github-username>.github.io/*` → **API restrictions:** YouTube Data API v3 → Save.
5. Open `index.html` on GitHub (pencil icon to edit), set
   `var YOUTUBE_API_KEY = 'your-key';` and commit.

The key is free. Each live lookup uses 100 of the 10,000 free daily units, and the page remembers each result for 30 minutes, so normal use stays well within it.
Because it is restricted to your site, it can't be misused elsewhere.
