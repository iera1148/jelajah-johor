/** Jelajah Johor project logo — official supplied artwork (public/img/jelajah-logo.png).
 *  Rendered via <img> so the supplied design is never redrawn or distorted.
 *  On dark backgrounds the navy text is hard to read, so an inverted variant is used. */

const LOGO_SRC = 'public/img/jelajah-logo.png';

export function logoHtml(opts?: { dark?: boolean; className?: string }): string {
  const cls = opts?.className ?? '';
  const variant = opts?.dark ? ' jj-logo-img dark' : ' jj-logo-img';
  return `<img src="${LOGO_SRC}" alt="Jelajah Johor" class="${cls}${variant}" draggable="false">`;
}

// Backwards-compatible helper used by main.ts boot
export function logoSvg(): string { return logoHtml(); }
