import { YOUTUBE_PLAYER_PAGE } from './config';
import { Channel } from './m3u';

/**
 * Official YouTube channels of the 6 biggest Pakistani news channels (verified
 * channels, by subscribers, Dec 2026). They play through YouTube's own embedded
 * player, inside the hosted player page (see youtube-player/SETUP.md).
 */
const NEWS: { name: string; channelId: string; logo: string }[] = [
  {
    name: 'Geo News',
    channelId: 'UC_vt34wimdCzdkrzVejwX9g',
    logo: 'https://yt3.googleusercontent.com/ba1XSUznVGirkC7dP-iDCf3EcL8uUjDea3-4wxkqdyWGUlCVwLXotwRNdjQBRYg7VQ4dIEI7=s240-c-k-c0x00ffffff-no-rj',
  },
  {
    name: 'ARY News',
    channelId: 'UCMmpLL2ucRHAXbNHiCPyIyg',
    logo: 'https://yt3.googleusercontent.com/aFll6hZv30m0y0jJbjNYLlyuzYtOPQ7ctxXD7XW2ND8tmEhV8yHrHo8PSFcmb5LlrazeRJLd1A=s240-c-k-c0x00ffffff-no-rj',
  },
  {
    name: 'SAMAA TV',
    channelId: 'UCJekW1Vj5fCVEGdye_mBN6Q',
    logo: 'https://yt3.googleusercontent.com/tTXEQKei5Aknpq66juIUMMOGsU9iGNzMcWyeYau6bnxMLxN_i7THGsFS1AtQ09OARSklaMZ6_w=s240-c-k-c0x00ffffff-no-rj',
  },
  {
    name: 'Dunya News',
    channelId: 'UCnMBV5Iw4WqKILKue1nP6Hg',
    logo: 'https://yt3.googleusercontent.com/EmB54Qk4In8FzGBiKsAdJgBUiFEA0okL9CsRd6VV7BmBQMEQldJeD6gPiQMlsnTXOfJhBhN9RQ=s240-c-k-c0x00ffffff-no-rj',
  },
  {
    name: '92 News HD',
    channelId: 'UCsgC5cbz3DE2Shh34gNKiog',
    logo: 'https://yt3.googleusercontent.com/hSTolMeWLzOEL4imZHpmbp_nVqpGU-sFh6k3G0GvPG2Hj7cLGEfNAmbtnwgnatptpHMlXD-7=s240-c-k-c0x00ffffff-no-rj',
  },
  {
    name: 'Express News',
    channelId: 'UCTur7oM6mLL0rM2k0znuZpQ',
    logo: 'https://yt3.googleusercontent.com/k-jivmg9360iSkUzKNQ_BTIXiQvvz2SfV26vOD4X6xQ93JnPqh9u5ouW5cHZerQZ1c0lTxLu3g=s240-c-k-c0x00ffffff-no-rj',
  },
];

/**
 * Each channel's live video id (checked 2026-12-18). Used when the player page
 * has no YouTube API key. A channel gets a new id when it restarts its stream:
 * then update it here, or add an API key to the player page (see SETUP.md).
 */
const LIVE_VIDEO_IDS: Record<string, string> = {
  UC_vt34wimdCzdkrzVejwX9g: 't3fvgmDDmdc', // Geo News
  UCMmpLL2ucRHAXbNHiCPyIyg: 'TWf719N6RDo', // ARY News
  UCJekW1Vj5fCVEGdye_mBN6Q: 'aiod9yHW7kU', // SAMAA TV
  UCnMBV5Iw4WqKILKue1nP6Hg: 'T4kvqCXSu0E', // Dunya News
  UCsgC5cbz3DE2Shh34gNKiog: 'A6ZQOpoh5mc', // 92 News HD
  UCTur7oM6mLL0rM2k0znuZpQ: 'KNvaWHgOBMw', // Express News
};

export const YOUTUBE_CATEGORY = 'YouTube Live';

export const YOUTUBE_NEWS: Channel[] = NEWS.map((n) => ({
  id: `yt-${n.channelId}`,
  key: `yt-${n.channelId}`,
  name: n.name,
  url: `https://www.youtube.com/channel/${n.channelId}/live`,
  logo: n.logo,
  categories: [YOUTUBE_CATEGORY, 'News'],
  headers: {},
  youtubeChannelId: n.channelId,
}));

/** Address of the hosted player page for a channel ('' if the page is not set up yet). */
export function youtubePlayerUrl(channelId: string): string {
  if (!YOUTUBE_PLAYER_PAGE) {
    return '';
  }
  const v = LIVE_VIDEO_IDS[channelId];
  return `${YOUTUBE_PLAYER_PAGE}?channel=${channelId}${v ? `&v=${v}` : ''}`;
}
