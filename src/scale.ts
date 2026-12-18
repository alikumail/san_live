import { Dimensions } from 'react-native';

/**
 * The screens are designed for 1920 x 1080. s(n) turns a size from that design
 * into the same proportion of this TV's screen, so the layout looks the same on
 * 720p, 1080p and 4K TVs. Use it for every size: text, spacing, borders, tiles.
 */
const DESIGN_WIDTH = 1920;
const DESIGN_HEIGHT = 1080;

const { width, height } = Dimensions.get('window');

export const SCALE = Math.min(width / DESIGN_WIDTH, height / DESIGN_HEIGHT) || 1;

/** A size from the 1920 x 1080 design, scaled to this screen (whole pixels, at least 1). */
export function s(size: number): number {
  return size === 0 ? 0 : Math.max(1, Math.round(size * SCALE));
}

console.info(`[scale] screen ${width}x${height}, scale ${SCALE.toFixed(2)}`);
