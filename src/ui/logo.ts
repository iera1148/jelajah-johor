/** Original Jelajah Johor project logo (inline SVG, no official insignia).
 *  Motif: Rumah Limas Johor roof over twin rail tracks in a gold ring. */

declare global {
  interface Window { JJ_LOGO_SVG?: string }
}

const SVG = `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Jelajah Johor logo">
  <defs>
    <linearGradient id="jjGold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#D3B575"/>
      <stop offset="1" stop-color="#B89A5E"/>
    </linearGradient>
    <linearGradient id="jjRoof" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#94364A"/>
      <stop offset="1" stop-color="#7D2535"/>
    </linearGradient>
    <linearGradient id="jjBody" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1D3A5F"/>
      <stop offset="1" stop-color="#142B46"/>
    </linearGradient>
  </defs>
  <!-- heritage ring -->
  <circle cx="32" cy="32" r="30" fill="#FFFDF8" stroke="url(#jjGold)" stroke-width="3"/>
  <circle cx="32" cy="32" r="25.5" fill="none" stroke="#B89A5E" stroke-width="1" stroke-dasharray="2.5 3.5" opacity=".8"/>
  <!-- Rumah Limas Johor roof silhouette -->
  <path d="M32 12 L18 26 L23 26 L23 22 L27 26 L37 26 L41 22 L41 26 L46 26 Z" fill="url(#jjRoof)"/>
  <path d="M32 12 L32 8 M29 10.5 L32 8 L35 10.5" stroke="#B89A5E" stroke-width="2" fill="none" stroke-linecap="round"/>
  <!-- house body with door -->
  <rect x="23" y="26" width="18" height="12" rx="1.5" fill="url(#jjBody)"/>
  <rect x="29.5" y="30" width="5" height="8" rx="1" fill="#D3B575"/>
  <!-- twin railway tracks -->
  <path d="M10 46 H54" stroke="#B89A5E" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M12 51 H52" stroke="#594437" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M16 44.5 L14 52.5 M26 44.5 L24 52.5 M38 44.5 L36 52.5 M50 44.5 L48 52.5" stroke="#594437" stroke-width="1.6" opacity=".85"/>
</svg>`;

// single source used by ui/logo.ts render helper
if (typeof window !== 'undefined') window.JJ_LOGO_SVG = SVG;

export function logoSvg(): string { return SVG; }
