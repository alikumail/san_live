import AsyncStorage from '@amazon-devices/react-native-async-storage__async-storage';
import { PLAYLISTS } from './config';

/**
 * Keeps a copy of each channel list (M3U text) on the device, so opening a language
 * or Favorites is instant. A copy older than REFRESH_AFTER_MS is still used right
 * away, and a fresh copy is downloaded quietly for next time.
 */
const STORAGE_PREFIX = 'sanlive.playlist.v1:';
const REFRESH_AFTER_MS = 60 * 60 * 1000; // 1 hour

interface Cached {
  text: string;
  at: number;
}

const memory = new Map<string, Cached>();
const downloads = new Map<string, Promise<string>>();

async function readStored(url: string): Promise<Cached | null> {
  const inMemory = memory.get(url);
  if (inMemory) {
    return inMemory;
  }
  try {
    const raw = await AsyncStorage.getItem(STORAGE_PREFIX + url);
    if (raw) {
      const cached = JSON.parse(raw) as Cached;
      memory.set(url, cached);
      return cached;
    }
  } catch {
    // a broken copy is simply downloaded again
  }
  return null;
}

/** Downloads a list and stores it (one download per address at a time). */
function download(url: string): Promise<string> {
  const running = downloads.get(url);
  if (running) {
    return running;
  }
  const task = fetch(url)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Playlist download failed (HTTP ${response.status})`);
      }
      return response.text();
    })
    .then((text) => {
      console.info(`[playlists] saved ${url.split('/').pop()} (${Math.round(text.length / 1024)} KB)`);
      const cached = { text, at: Date.now() };
      memory.set(url, cached);
      AsyncStorage.setItem(STORAGE_PREFIX + url, JSON.stringify(cached)).catch(() => {});
      return text;
    })
    .finally(() => downloads.delete(url));
  downloads.set(url, task);
  return task;
}

/** The list's text: the stored copy if there is one (refreshed in the background when old), else downloaded. */
export async function getPlaylistText(url: string): Promise<string> {
  const cached = await readStored(url);
  if (cached) {
    if (Date.now() - cached.at > REFRESH_AFTER_MS) {
      download(url).catch(() => {}); // keep using the old copy if this fails
    }
    return cached.text;
  }
  return download(url);
}

/** Downloads every language's list one after another, in the background, if its copy is old or missing. */
export async function prefetchPlaylists(): Promise<void> {
  for (const p of PLAYLISTS) {
    const cached = await readStored(p.url);
    if (!cached || Date.now() - cached.at > REFRESH_AFTER_MS) {
      try {
        await download(p.url);
      } catch {
        // try again next time
      }
    }
  }
}
