import AsyncStorage from '@amazon-devices/react-native-async-storage__async-storage';
import { useSyncExternalStore } from 'react';
import { Channel } from './m3u';

const STORAGE_KEY = 'sanlive.favorites.v1';

/**
 * Channels that start out as favorites: the YouTube Live news channels and the Geo TV network.
 * Matches "Geo" as a word in the name, but not iptv-org's "[Geo-blocked]" label.
 */
export function isDefaultFavorite(channel: Channel): boolean {
  // The built-in YouTube Live news and international channels start in Favorites
  if (channel.youtubeChannelId || channel.builtIn) {
    return true;
  }
  const name = channel.name.replace(/\[[^\]]*\]/g, ' ');
  return /\bgeo\b/i.test(name) && !isRemovedDefault(channel);
}

/** Channels that were default favorites before and are now taken out (once; the user can add them back). */
function isRemovedDefault(channel: Channel): boolean {
  return /harpal\s*geo/i.test(channel.name);
}
const REMOVED_MARK = 'removed:';

interface Stored {
  favorites: string[];
  /** Default favorites already added once, so removing one keeps it removed. */
  defaultsApplied: string[];
}

class FavoritesStore {
  private favorites = new Set<string>();
  private defaultsApplied = new Set<string>();
  private loaded: Promise<void> | null = null;
  private version = 0;
  private listeners = new Set<() => void>();

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Changes whenever favorites change (for useSyncExternalStore). */
  getVersion = () => this.version;

  isFavorite(channel: Channel): boolean {
    return this.favorites.has(channel.key);
  }

  /** Loads saved favorites, then adds default favorites (Geo) found in this playlist. */
  async init(channels: Channel[]): Promise<void> {
    if (!this.loaded) {
      this.loaded = this.load();
    }
    await this.loaded;

    let changed = false;
    for (const ch of channels) {
      // Take out former default favorites, once
      if (isRemovedDefault(ch) && !this.defaultsApplied.has(REMOVED_MARK + ch.key)) {
        this.defaultsApplied.add(REMOVED_MARK + ch.key);
        this.defaultsApplied.add(ch.key);
        this.favorites.delete(ch.key);
        changed = true;
      }
      if (isDefaultFavorite(ch) && !this.defaultsApplied.has(ch.key)) {
        this.defaultsApplied.add(ch.key);
        this.favorites.add(ch.key);
        changed = true;
      }
    }
    if (changed) {
      this.emit();
      this.save();
    }
  }

  /** Adds or removes a favorite. Returns true if it is now a favorite. */
  toggle(channel: Channel): boolean {
    const nowFavorite = !this.favorites.has(channel.key);
    if (nowFavorite) {
      this.favorites.add(channel.key);
    } else {
      this.favorites.delete(channel.key);
    }
    this.emit();
    this.save();
    return nowFavorite;
  }

  private async load() {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data: Stored = JSON.parse(raw);
        this.favorites = new Set(data.favorites ?? []);
        this.defaultsApplied = new Set(data.defaultsApplied ?? []);
        console.info(`[favorites] loaded ${this.favorites.size} favorite(s)`);
        this.emit();
      }
    } catch (e) {
      console.warn('[favorites] could not load', e);
    }
  }

  private save() {
    const data: Stored = {
      favorites: [...this.favorites],
      defaultsApplied: [...this.defaultsApplied],
    };
    console.info(`[favorites] saving ${data.favorites.length} favorite(s)`);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch((e) =>
      console.warn('[favorites] could not save', e),
    );
  }

  private emit() {
    this.version++;
    this.listeners.forEach((l) => l());
  }
}

export const favorites = new FavoritesStore();

/** Re-renders the component whenever favorites change. */
export function useFavoritesVersion() {
  return useSyncExternalStore(favorites.subscribe, favorites.getVersion);
}
