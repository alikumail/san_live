import kidsChannels from './data/kidsChannels.json';
import { Channel } from './m3u';

export const CARTOONS_CATEGORY = 'Cartoons';

/**
 * Children's and cartoon channels: German ones first (RiC, ORF Kids), then
 * free English cartoon channels. All are official free streams. To add one, copy an entry (url = the stream address).
 */
const CHANNELS: {
  id: string;
  name: string;
  url: string;
  logo: string;
  hlsSequenceMode?: boolean;
  /** One of the top German kids channels: starts in Favorites. */
  favorite?: boolean;
}[] = [
  // The best-known German kids channels that are live (they start in Favorites)
  {
    id: 'kika',
    name: 'KiKA',
    url: 'https://dash4.antik.sk/live/test_kika_tizen/playlist.m3u8',
    logo: 'https://i.imgur.com/vZdNp5S.png',
    favorite: true,
  },
  {
    id: 'nickelodeon-de',
    name: 'Nickelodeon (Deutschland)',
    url: 'https://ma.anixa.tv/clips/stream/nickelodeon/playlist.php',
    logo: 'https://i.imgur.com/E84jnP8.png',
    favorite: true,
  },
  {
    id: 'spongebob-de',
    name: 'SpongeBob Schwammkopf',
    url: 'https://jmp2.uk/plu-5d00e8adaab96b5635b2a005.m3u8',
    logo: 'https://images.pluto.tv/channels/5d00e8adaab96b5635b2a005/colorLogoPNG.png',
    favorite: true,
  },
  {
    id: 'nick-jr-club-de',
    name: 'Nick Jr. Club',
    url: 'https://jmp2.uk/plu-67f3eb1c443f0671bc03ece8.m3u8',
    logo: 'https://images.pluto.tv/channels/67f3eb1c443f0671bc03ece8/colorLogoPNG_1748329104247.png',
    favorite: true,
  },
  {
    id: 'nickelodeon-classics-de',
    name: 'Nickelodeon Classics',
    url: 'https://jmp2.uk/plu-67f3eb800a1beb98767ca748.m3u8',
    logo: 'https://images.pluto.tv/channels/67f3eb800a1beb98767ca748/colorLogoPNG_1749200817646.png',
    favorite: true,
  },
  {
    id: 'ric',
    name: 'RiC',
    url: 'https://rictv.iptv-playoutcenter.de/rictv/rictv-web/playlist.m3u8',
    logo: 'https://i.imgur.com/4wMZ8Em.png',
  },
  {
    id: 'orf-kids',
    // Austrian public broadcaster's kids channel (German language)
    name: 'ORF Kids',
    url: 'https://web12.mdn.ors.at/orf/web12/qxa/manifest.mpd',
    logo: 'https://i.imgur.com/Zxuah2b.png',
  },
  // Free 24/7 cartoon channels (official streams of the free ad-supported TV services)
  {
    id: 'baby-shark-tv',
    name: 'Baby Shark TV',
    url: 'https://newidco-babysharktv-1-us.roku.wurl.tv/playlist.m3u8',
    logo: 'https://i.imgur.com/SbBKr8L.png',
  },
  {
    id: 'green-gold-tv',
    name: 'Green Gold TV',
    url: 'https://cc-szrmqvu8zkg16.akamaized.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-szrmqvu8zkg16/greengold/stream/grngld/playlist.m3u8',
    logo: 'https://i.ibb.co/TDPsPVkT/Greengoldtv.png',
  },
  {
    id: 'happykids',
    name: 'HappyKids',
    url: 'https://dil9xdvretp0f.cloudfront.net/index.m3u8',
    logo: 'https://i.imgur.com/cPrUCFw.png',
  },
  {
    id: 'kartoon-channel',
    name: 'Kartoon Channel!',
    url: 'https://lightning-fnf-samsungaus.amagi.tv/playlist.m3u8',
    logo: 'https://i.imgur.com/1luzP3T.png',
  },
  {
    id: 'lego-channel',
    name: 'Lego Channel',
    url: 'https://dltiqboxjw21d.cloudfront.net/index.m3u8',
    logo: 'https://i.imgur.com/xePwW13.png',
  },
  {
    id: 'metv-toons',
    name: 'MeTV Toons',
    url: 'https://sr-live-weigel1.akamaized.net/out/v1/0d1dbf29e64e47bc991796cc24fbeb97/index_2.m3u8',
    logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2b/MeTV_Toons.png/250px-MeTV_Toons.png',
  },
  {
    id: 'moonbug-kids',
    name: 'Moonbug Kids',
    url: 'https://moonbug-rokuus.amagi.tv/playlist.m3u8',
    logo: 'https://i.imgur.com/vZHtxQb.png',
  },
  {
    id: 'ninja-kidz-tv',
    name: 'Ninja Kidz TV',
    url: 'https://playworksdigital-ninjakidztv-1-us.vizio.wurl.tv/playlist.m3u8',
    logo: 'https://i.imgur.com/7EngqUi.png',
  },
  {
    id: 'pbs-kids',
    name: 'PBS Kids',
    url: 'https://livestream.pbskids.org/out/v1/14507d931bbe48a69287e4850e53443c/est.m3u8',
    logo: 'https://i.imgur.com/fg8c9WK.png',
  },
  {
    id: 'ryan-and-friends',
    name: 'Ryan and Friends',
    url: 'https://ryanandfriends-samsungau.amagi.tv/playlist.m3u8',
    logo: 'https://i.imgur.com/jcIprmt.png',
  },
  {
    id: 'smurf-tv',
    name: 'Smurf TV',
    url: 'https://ta-sg1.vidinfra.com/ta-sg1/97bf70b4-9756-4e85-9012-11a984082df0/master.m3u8',
    logo: 'https://img.static-ottera.com/prod/tg/linear_channel/thumbnails/widescreen/EJIyYyBMkbW5UntSCAkGp-uLla7Z8KWHvDjyEqoOf3k.jpg',
  },
  {
    id: 'super-simple-songs',
    name: 'Super Simple Songs',
    url: 'https://janson-supersimplesongs-1-us.roku.wurl.tv/playlist.m3u8',
    logo: 'https://i.imgur.com/3k4F7O9.png',
  },
  {
    id: 'teletubbies',
    name: 'Teletubbies',
    url: 'https://dv8lsrd8fecw9.cloudfront.net/master.m3u8',
    logo: 'https://i.imgur.com/J9iWjWL.png',
  },
  {
    id: 'the-jungle-book',
    name: 'The Jungle Book',
    url: 'https://cc-4bhi5osabejc9.akamaized.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-4bhi5osabejc9/junglebook.m3u8',
    logo: 'https://pash.ink/storage/uploads/JungleBook_Logo.png',
  },
];

const CURATED: Channel[] = CHANNELS.map((c) => ({
  id: `cartoon-${c.id}`,
  key: `cartoon-${c.id}`,
  name: c.name,
  url: c.url,
  logo: c.logo,
  categories: c.favorite ? [CARTOONS_CATEGORY, 'Germany'] : [CARTOONS_CATEGORY],
  headers: {},
  hlsSequenceMode: c.hlsSequenceMode,
  builtIn: c.favorite,
}));

interface KidsChannel {
  name: string;
  url: string;
  logo: string;
  country: string;
  headers: Record<string, string>;
}

/**
 * Hundreds more live kids channels, grouped by country. Made by
 * scripts/update-cartoons.py, which keeps only channels that were live when it ran.
 */
const MORE: Channel[] = (kidsChannels as KidsChannel[])
  .filter((c) => !CURATED.some((k) => k.url === c.url))
  .map((c, i) => ({
    id: `kids-${i}-${c.url}`,
    key: c.url,
    name: c.name,
    url: c.url,
    logo: c.logo || undefined,
    categories: [c.country],
    headers: c.headers,
  }));

export const CARTOONS: Channel[] = [...CURATED, ...MORE];
