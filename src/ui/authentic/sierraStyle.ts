/**
 * sierraStyle.ts — The original's typefaces and colours.
 *
 * Sizes are in original pixels, for use inside `AuthenticWindow`. The fonts are
 * extracted by `scripts/extract_authentic_views.py` and declared in `index.css`.
 */
import type { CSSProperties } from 'react';

const text = (family: string, fallback: string, size: number): CSSProperties => ({
  fontFamily: `'Sierra ${family}', ${fallback}`,
  fontSize: `${size}px`,
  lineHeight: `${size}px`,
  fontWeight: 'normal',
  letterSpacing: 0,
});

export const SIERRA_TEXT = {
  /** Things to pick in the shops and offices (font 10) */
  list: text('list', 'monospace', 6),
  /** What people say (font 1) */
  dialog: text('dialog', 'monospace', 12),
  /** Notices, inventory and weekends (font 4) */
  notice: text('notice', 'monospace', 9),
  /** Newspaper headlines (font 3) */
  newspaper: text('newspaper', 'serif', 9),
  /** Diplomas (font 8) */
  diploma: text('diploma', 'serif', 12),
};

export interface ListColors {
  color: string;
  shadow: string;
}

const HIGHLIGHT = '#7878f0';

/** Text with the hard one-pixel shadow of the original lists. */
export function listStyle(colors: ListColors, isHighlighted = false): CSSProperties {
  return {
    ...SIERRA_TEXT.list,
    color: isHighlighted ? HIGHLIGHT : colors.color,
    textShadow: `1px 1px 0 ${colors.shadow}`,
    whiteSpace: 'pre',
  };
}
