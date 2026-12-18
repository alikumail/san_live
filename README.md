# SanLive – IPTV for Fire TV (Vega OS)

An IPTV app for the new Fire TV Stick HD (Vega OS).

**Features**
- Start screen, 2 blocks per row: **★ Favorites** (your favorites from all languages mixed
  together) plus Urdu, Pashto, Panjabi (iptv-org playlists; edit `PLAYLISTS` in `src/config.ts`)
- **★ Favorites** is the first tab and opens by default. Hold OK or press ☰ Menu on a channel
  (or ☰ while watching) to add/remove it. Saved on the device. Geo TV channels (e.g. HarPal Geo)
  are favorites by default; see `isDefaultFavorite` in `src/favorites.ts`
- Channel grid (3 per row) with a category sidebar (News, Religious, Entertainment, …)
- Highlighting a channel plays a live preview with sound inside its tile
- OK expands the same stream to full screen (no reload); Back shrinks it into the tile again
- While watching: ▲/▼ changes channel, ⏯ pauses, OK retries an offline channel
- Back: full screen → channel list → language screen → exit
- Clear messages when a channel is offline (many free IPTV links go down regularly)

## Project layout
| File | What it does |
|---|---|
| `src/config.ts` | Language playlists and timings |
| `src/player/LivePlayer.ts` | The one shared live player (preview + full screen) |
| `src/player/VideoSurface.tsx` | Where the picture is drawn (tile or full screen) |
| `src/screens/LanguageScreen.tsx` | Start screen with the language choice |
| `src/m3u.ts` | Downloads and parses the M3U playlist |
| `src/App.tsx` | Loading screen, Back button, switching between list and player |
| `src/screens/ChannelListScreen.tsx` | Category sidebar + channel grid |
| `src/screens/PlayerScreen.tsx` | Video player, channel banner, remote keys |
| `src/w3cmedia/shakaplayer/ShakaPlayer.ts` | Wrapper around Shaka Player |
| `shaka-setup/` | Amazon's script that builds Shaka for Vega (runs on `npm install`) |
| `manifest.toml` | Vega app manifest (app id, name, icon, permissions) |

## 1. One-time setup (Mac)
1. Install **Vega Developer Tools / Vega SDK** from developer.amazon.com (Vega → Get started),
   and the **Vega Studio** VS Code extension.
2. You need Node 22+, Git, Python 3 and Java 21+ (needed to build Shaka).
3. In this folder:
   ```bash
   npm install          # also builds Shaka Player (takes a few minutes the first time)
   ```

## 2. Build
```bash
npm run build:app
```
Output:
- `build/armv7-release/*_armv7.vpkg` → Fire TV Stick
- `build/aarch64-release/*_aarch64.vpkg` → Virtual Device on Apple Silicon Mac
- `build/x86_64-release/*_x86_64.vpkg` → Virtual Device on Intel Mac

(Or open the folder in VS Code and use the Vega Studio build button.)

## 3. Run on the Virtual Device (no TV needed)
```bash
vega virtual-device start
vega run-app build/aarch64-release/<name>_aarch64.vpkg
```
Use the arrow keys and Enter as the remote.

## 4. Run on your Fire TV Stick
1. On the TV: **Settings → My Fire TV → About**, click the device name 7 times.
2. **Settings → My Fire TV → Developer Options → Developer Mode → Continue**. Note the 6-character code.
3. On the Mac (same Wi-Fi network):
   ```bash
   vega devmode login
   vega devmode enable-device --code <CODE>
   vega device list
   vega run-app build/armv7-release/<name>_armv7.vpkg
   ```

## 5. Publish to the Amazon Appstore
1. developer.amazon.com → Developer Console → **Add new app** → choose Vega / Fire TV.
2. Upload the **armv7 release `.vpkg`**.
3. Add icon, 1920×1080 screenshots, description, content rating and a **privacy policy URL**.
4. Submit for review.

> ⚠️ Amazon reviews the *content* of IPTV apps. Apps that play channels you don't have
> rights to are often rejected. For the store, use streams you own or are licensed to
> distribute; the iptv-org list is fine for personal testing.

## Adding or changing languages
Edit `PLAYLISTS` in `src/config.ts`, then rebuild.
# san_live

## Refreshing the Cartoons channels
The Cartoons block holds a few hand-picked channels (`src/cartoons.ts`) plus
about 300 live kids channels from iptv-org (`src/data/kidsChannels.json`).
To refresh that list with the channels that are live today, run
`python3 scripts/update-cartoons.py`, then rebuild the app.
