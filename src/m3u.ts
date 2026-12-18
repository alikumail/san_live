import { getPlaylistText } from './playlistCache';

export interface Channel {
  id: string;
  /** Stable key used for favorites: the tvg-id if the playlist has one, else the URL. */
  key: string;
  tvgId?: string;
  name: string;
  url: string;
  logo?: string;
  categories: string[];
  /** Extra HTTP headers some streams need (from #EXTVLCOPT lines). */
  headers: Record<string, string>;
  /** Set for YouTube Live channels, which play in YouTube's embedded player. */
  youtubeChannelId?: string;
  /** Built-in channel added by the app (starts in Favorites). */
  builtIn?: boolean;
  /** Play this HLS stream in Shaka's sequence mode (streams with separate .aac audio files). */
  hlsSequenceMode?: boolean;
}

export const ALL_CATEGORY = 'All';
export const FAVORITES_CATEGORY = '★ Favorites';

/** Parses `key="value"` pairs from an #EXTINF line. */
function parseAttributes(text: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([\w-]+)="([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    attrs[m[1].toLowerCase()] = m[2];
  }
  return attrs;
}

/** Finds the comma that separates attributes from the channel name (ignoring commas inside quotes). */
function findNameSeparator(line: string): number {
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      inQuotes = !inQuotes;
    } else if (c === ',' && !inQuotes) {
      return i;
    }
  }
  return -1;
}

export function parseM3U(text: string): Channel[] {
  const lines = text.split(/\r?\n/);
  const channels: Channel[] = [];

  let pending: Omit<Channel, 'url' | 'id' | 'key'> | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }

    if (line.startsWith('#EXTINF')) {
      const sep = findNameSeparator(line);
      const attrPart = sep >= 0 ? line.slice(0, sep) : line;
      const name = sep >= 0 ? line.slice(sep + 1).trim() : 'Unknown channel';
      const attrs = parseAttributes(attrPart);
      const group = attrs['group-title'] || '';
      const categories = group
        .split(';')
        .map((g) => g.trim())
        .filter((g) => g && g.toLowerCase() !== 'undefined');

      pending = {
        name: attrs['tvg-name'] && !name ? attrs['tvg-name'] : name,
        logo: attrs['tvg-logo'] || undefined,
        tvgId: attrs['tvg-id'] || undefined,
        categories: categories.length ? categories : ['Other'],
        headers: {},
      };
      continue;
    }

    if (line.startsWith('#EXTVLCOPT:')) {
      if (pending) {
        const opt = line.slice('#EXTVLCOPT:'.length);
        const eq = opt.indexOf('=');
        if (eq > 0) {
          const key = opt.slice(0, eq).trim().toLowerCase();
          const value = opt.slice(eq + 1).trim();
          if (key === 'http-referrer' || key === 'http-referer') {
            pending.headers.Referer = value;
          } else if (key === 'http-user-agent') {
            pending.headers['User-Agent'] = value;
          } else if (key === 'http-origin') {
            pending.headers.Origin = value;
          }
        }
      }
      continue;
    }

    if (line.startsWith('#')) {
      continue;
    }

    // A URL line: belongs to the previous #EXTINF.
    if (pending) {
      channels.push({ ...pending, url: line, id: `${channels.length}-${line}`, key: pending.tvgId || line });
      pending = null;
    }
  }

  return channels;
}

/** Category list in a stable order: All first, then by number of channels. */
export function getCategories(channels: Channel[]): string[] {
  const counts = new Map<string, number>();
  for (const ch of channels) {
    for (const c of ch.categories) {
      counts.set(c, (counts.get(c) ?? 0) + 1);
    }
  }
  const sorted = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name]) => name);
  return [ALL_CATEGORY, ...sorted];
}

/** A language's channels, from the copy kept on the device when there is one (see playlistCache). */
export async function loadPlaylist(url: string): Promise<Channel[]> {
  const text = await getPlaylistText(url);
  const channels = parseM3U(text);
  if (channels.length === 0) {
    throw new Error('The playlist has no channels');
  }
  return channels;
}
