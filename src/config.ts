export interface PlaylistOption {
  id: string;
  /** Name shown on the start screen */
  name: string;
  /** Name in its own script */
  nativeName: string;
  /** Empty for the special Favorites option, which combines all languages. */
  url: string;
}

/** Start-screen option that shows favorites from every language. */
export const FAVORITES_OPTION: PlaylistOption = {
  id: 'favorites',
  name: 'Favorites',
  nativeName: '★',
  url: '',
};

/** Start-screen option with German cartoon and kids channels (see cartoons.ts). */
export const CARTOONS_OPTION: PlaylistOption = {
  id: 'cartoons',
  name: 'Cartoons',
  nativeName: 'Kids',
  url: '',
};

/** Languages offered on the start screen. Add more entries here. */
export const PLAYLISTS: PlaylistOption[] = [
  {
    id: 'urd',
    name: 'Urdu',
    nativeName: 'اردو',
    url: 'https://iptv-org.github.io/iptv/languages/urd.m3u',
  },
];

/** How long a channel tile must stay highlighted before its live preview starts (ms). */
export const PREVIEW_DELAY_MS = 800;

/** How long to wait after the last Up/Down press before switching channel (ms). */
export const CHANNEL_SWITCH_DELAY_MS = 700;

/** How long the channel name banner stays on screen while watching (ms). */
export const BANNER_TIMEOUT_MS = 4000;

/** If a stream has not started playing after this long, show an error (ms). */
export const STREAM_START_TIMEOUT_MS = 20000;

/**
 * Web address of the SanLive YouTube player page (youtube-player/index.html),
 * hosted on GitHub Pages. YouTube only plays inside a real website, so the app
 * opens this page. See youtube-player/SETUP.md. Must end with a slash.
 * Example: 'https://yourname.github.io/sanlive-player/'
 */
export const YOUTUBE_PLAYER_PAGE = 'https://alikumail.github.io/san_live/youtube-player/';

/**
 * true: open YouTube's own player page directly, so ads can be blocked and skipped
 * (see src/player/directPlayer.ts). If YouTube refuses it, the app falls back to
 * YOUTUBE_PLAYER_PAGE by itself. false: always use YOUTUBE_PLAYER_PAGE (no ad blocking).
 */
export const DIRECT_PLAYER = true;

/** Block and skip YouTube ads in the direct player. */
export const BLOCK_ADS = true;

/**
 * With BLOCK_ADS: also run Ghostery's YouTube rules (src/player/ghosteryRules.ts).
 * When ads start getting through again, update them: npm run update-adblock.
 */
export const GHOSTERY_RULES = true;
