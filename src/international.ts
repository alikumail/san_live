import { Channel } from './m3u';

export const INTERNATIONAL_CATEGORY = 'International';

/**
 * Famous international channels, from each broadcaster's own official stream.
 * They start in Favorites. To add one, copy an entry (url = the stream address).
 */
const CHANNELS: {
  id: string;
  name: string;
  url: string;
  logo: string;
  categories: string[];
  hlsSequenceMode?: boolean;
}[] = [
  {
    id: 'aljazeera-english',
    name: 'Al Jazeera English',
    url: 'https://live-hls-apps-aje-fa.getaj.net/AJE/index.m3u8',
    logo: 'https://i.imgur.com/7bRVpnu.png',
    categories: [INTERNATIONAL_CATEGORY, 'News'],
  },
  {
    id: 'bbc-news',
    name: 'BBC News',
    url: 'https://vs-cmaf-push-ww-live.akamaized.net/x=4/i=urn:bbc:pips:service:bbc_news_channel_hd/pc_hd_abr_v2.mpd',
    logo: 'https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_BBC_NEWS/images/LOGO_HD/image.png',
    categories: [INTERNATIONAL_CATEGORY, 'News'],
  },
  {
    id: 'das-erste',
    name: 'Das Erste (ARD, German)',
    url: 'https://daserste-live.ard-mcdn.de/daserste/live/hls/int/master.m3u8',
    logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d1/ARD_Dachmarke_2014.svg/960px-ARD_Dachmarke_2014.svg.png',
    categories: [INTERNATIONAL_CATEGORY, 'General'],
    // Its audio comes as separate .aac files
    hlsSequenceMode: true,
  },
  {
    id: 'tagesschau24',
    name: 'tagesschau24 (German news)',
    url: 'https://tagesschau.akamaized.net/hls/live/2020115/tagesschau/tagesschau_1/master.m3u8',
    logo: 'https://i.imgur.com/LH0Gctv.png',
    categories: [INTERNATIONAL_CATEGORY, 'News'],
  },
];

export const INTERNATIONAL: Channel[] = CHANNELS.map((c) => ({
  id: `intl-${c.id}`,
  key: `intl-${c.id}`,
  name: c.name,
  url: c.url,
  logo: c.logo,
  categories: c.categories,
  headers: {},
  builtIn: true,
  hlsSequenceMode: c.hlsSequenceMode,
}));
