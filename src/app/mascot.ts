import { escapeHtml } from './ui'

export type MascotMood = 'greet' | 'encourage' | 'celebrate'

/**
 * Personaje original: «Coki», un pequeño ericito musical con púas redondeadas
 * en los colores de la app. Sin parecido con mascotas comerciales.
 */
export function mascotSvg(mood: MascotMood = 'greet', size = 84): string {
  const eyes =
    mood === 'celebrate'
      ? `<path d="M31 46q4-5 8 0M61 46q4-5 8 0" fill="none" stroke="#000807" stroke-width="3.2" stroke-linecap="round"/>`
      : mood === 'encourage'
        ? `<circle cx="35" cy="46" r="4.2" fill="#000807"/><circle cx="33.8" cy="44.5" r="1.4" fill="#fbf9ff"/>
           <circle cx="65" cy="46" r="4.2" fill="#000807"/><circle cx="63.8" cy="44.5" r="1.4" fill="#fbf9ff"/>`
        : `<circle cx="35" cy="45" r="4" fill="#000807"/><circle cx="33.8" cy="43.6" r="1.3" fill="#fbf9ff"/>
           <circle cx="65" cy="45" r="4" fill="#000807"/><circle cx="63.8" cy="43.6" r="1.3" fill="#fbf9ff"/>`

  const mouth =
    mood === 'celebrate'
      ? `<path d="M43 56q7 8 14 0z" fill="#000807"/><path d="M46 58.5q4 2.8 8 0" fill="#CC79A7"/>`
      : mood === 'encourage'
        ? `<path d="M44 57q6 4 12 0" fill="none" stroke="#000807" stroke-width="2.8" stroke-linecap="round"/>`
        : `<path d="M43 55.5q7 6 14 0" fill="none" stroke="#000807" stroke-width="2.8" stroke-linecap="round"/>`

  const paws =
    mood === 'celebrate'
      ? `<ellipse cx="20" cy="54" rx="7" ry="10" transform="rotate(-38 20 54)" fill="#fbf9ff" stroke="#000807" stroke-width="2.6"/>
         <ellipse cx="80" cy="54" rx="7" ry="10" transform="rotate(38 80 54)" fill="#fbf9ff" stroke="#000807" stroke-width="2.6"/>`
      : mood === 'greet'
        ? `<ellipse cx="24" cy="70" rx="8" ry="6" fill="#fbf9ff" stroke="#000807" stroke-width="2.6"/>
           <ellipse class="mascot-wave" cx="81" cy="58" rx="6.5" ry="9.5" transform="rotate(32 81 58)" fill="#fbf9ff" stroke="#000807" stroke-width="2.6"/>`
        : `<ellipse cx="26" cy="71" rx="8" ry="6" fill="#fbf9ff" stroke="#000807" stroke-width="2.6"/>
           <ellipse cx="74" cy="71" rx="8" ry="6" fill="#fbf9ff" stroke="#000807" stroke-width="2.6"/>`

  const sparkles =
    mood === 'celebrate'
      ? `<g class="mascot-sparkles" fill="#F0E442" stroke="#000807" stroke-width="1.4">
           <path d="M12 18l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>
           <path d="M88 15l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" fill="#61e786"/>
           <circle cx="85" cy="34" r="3" fill="#56B4E9"/>
         </g>`
      : mood === 'encourage'
        ? `<circle class="mascot-note" cx="84" cy="22" r="4" fill="#61e786" stroke="#000807" stroke-width="1.5"/>`
        : ''

  return `<svg class="mascot mascot-${mood}" width="${size}" height="${size}" viewBox="0 0 100 94" aria-hidden="true">
    <g class="mascot-body">
      <!-- Corona de púas suaves -->
      <path d="M17 44c-3-16 6-26 16-23 3-11 15-15 24-9 9-6 21-1 23 11 11-2 18 9 13 23 2 14-8 27-21 29H32C20 71 13 58 17 44z" fill="#9792e3" stroke="#000807" stroke-width="3"/>
      <!-- Pequeña hoja verde musical arriba -->
      <path d="M50 13c0-6 7-10 13-7-2 7-7 10-13 7z" fill="#61e786" stroke="#000807" stroke-width="2.2"/>
      <!-- Orejitas -->
      <circle cx="24" cy="30" r="8" fill="#fbf9ff" stroke="#000807" stroke-width="2.8"/>
      <circle cx="24" cy="30" r="3.5" fill="#CC79A7"/>
      <circle cx="76" cy="30" r="8" fill="#fbf9ff" stroke="#000807" stroke-width="2.8"/>
      <circle cx="76" cy="30" r="3.5" fill="#CC79A7"/>
      <!-- Carita -->
      <ellipse cx="50" cy="52" rx="30" ry="26" fill="#fbf9ff" stroke="#000807" stroke-width="3"/>
      <!-- Mejillas suaves -->
      <ellipse cx="29" cy="55" rx="5.5" ry="3.5" fill="#E69F00" opacity="0.45"/>
      <ellipse cx="71" cy="55" rx="5.5" ry="3.5" fill="#E69F00" opacity="0.45"/>
      <!-- Naricita redonda -->
      <ellipse cx="50" cy="50" rx="4.2" ry="3" fill="#000807"/>
      ${eyes}
      ${mouth}
      ${paws}
      <!-- Patitas -->
      <ellipse cx="38" cy="80" rx="8" ry="5" fill="#66666e" stroke="#000807" stroke-width="2.6"/>
      <ellipse cx="62" cy="80" rx="8" ry="5" fill="#66666e" stroke="#000807" stroke-width="2.6"/>
    </g>
    ${sparkles}
  </svg>`
}

/** Motivos geométricos originales para el álbum de stickers. */
export type StickerMotif =
  | 'sun'
  | 'moon'
  | 'cloud'
  | 'flower'
  | 'heart'
  | 'leaf'
  | 'star'
  | 'diamond'
  | 'music'
  | 'rainbow'
  | 'crown'
  | 'rocket'
  | 'shell'
  | 'balloon'
  | 'kite'
  | 'mountain'
  | 'wave'
  | 'trophy'

const MOTIF_SVG: Record<StickerMotif, string> = {
  sun: `<circle cx="32" cy="32" r="11" fill="currentColor" stroke="#000807" stroke-width="2.5"/><path d="M32 10v6M32 48v6M10 32h6M48 32h6M16.5 16.5l4.2 4.2M43.3 43.3l4.2 4.2M47.5 16.5l-4.2 4.2M20.7 43.3l-4.2 4.2" stroke="#000807" stroke-width="2.8" stroke-linecap="round"/>`,
  moon: `<path d="M39 14a18 18 0 1 0 11 31 14 14 0 1 1-11-31z" fill="currentColor" stroke="#000807" stroke-width="2.5" stroke-linejoin="round"/>`,
  cloud: `<path d="M18 44h28a9 9 0 0 0 1-17.9A12 12 0 0 0 24 22a10 10 0 0 0-6 22z" fill="currentColor" stroke="#000807" stroke-width="2.5" stroke-linejoin="round"/>`,
  flower: `<circle cx="32" cy="19" r="7" fill="currentColor" stroke="#000807" stroke-width="2.2"/><circle cx="44" cy="28" r="7" fill="currentColor" stroke="#000807" stroke-width="2.2"/><circle cx="39" cy="42" r="7" fill="currentColor" stroke="#000807" stroke-width="2.2"/><circle cx="25" cy="42" r="7" fill="currentColor" stroke="#000807" stroke-width="2.2"/><circle cx="20" cy="28" r="7" fill="currentColor" stroke="#000807" stroke-width="2.2"/><circle cx="32" cy="32" r="6.5" fill="#F0E442" stroke="#000807" stroke-width="2.2"/>`,
  heart: `<path d="M32 50S13 38 13 24a10 10 0 0 1 19-4.5A10 10 0 0 1 51 24c0 14-19 26-19 26z" fill="currentColor" stroke="#000807" stroke-width="2.5" stroke-linejoin="round"/>`,
  leaf: `<path d="M16 48C16 26 30 14 48 16c2 18-10 32-32 32z" fill="currentColor" stroke="#000807" stroke-width="2.5" stroke-linejoin="round"/><path d="M16 48L38 26" stroke="#000807" stroke-width="2.2" stroke-linecap="round"/>`,
  star: `<path d="M32 12l5.8 12.2 13.4 1.6-10 9.4 2.7 13.3L32 42l-11.9 6.5 2.7-13.3-10-9.4 13.4-1.6z" fill="currentColor" stroke="#000807" stroke-width="2.4" stroke-linejoin="round"/>`,
  diamond: `<path d="M32 11l18 21-18 21-18-21z" fill="currentColor" stroke="#000807" stroke-width="2.5" stroke-linejoin="round"/><path d="M22 32h20" stroke="#000807" stroke-width="1.8" opacity=".45"/>`,
  music: `<path d="M25 41V19l20-4v22" fill="none" stroke="#000807" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="20" cy="43" r="6" fill="currentColor" stroke="#000807" stroke-width="2.4"/><circle cx="40" cy="39" r="6" fill="currentColor" stroke="#000807" stroke-width="2.4"/>`,
  rainbow: `<path d="M12 45a20 20 0 0 1 40 0" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><path d="M19 45a13 13 0 0 1 26 0" fill="none" stroke="#61e786" stroke-width="5" stroke-linecap="round"/><path d="M26 45a6 6 0 0 1 12 0" fill="none" stroke="#F0E442" stroke-width="4" stroke-linecap="round"/>`,
  crown: `<path d="M13 46l4-24 15 11 15-11 4 24z" fill="currentColor" stroke="#000807" stroke-width="2.5" stroke-linejoin="round"/><circle cx="17" cy="20" r="3.5" fill="#F0E442" stroke="#000807" stroke-width="2"/><circle cx="32" cy="30" r="3.5" fill="#61e786" stroke="#000807" stroke-width="2"/><circle cx="47" cy="20" r="3.5" fill="#56B4E9" stroke="#000807" stroke-width="2"/>`,
  rocket: `<path d="M32 10c10 8 12 22 10 32H22c-2-10 0-24 10-32z" fill="currentColor" stroke="#000807" stroke-width="2.5" stroke-linejoin="round"/><circle cx="32" cy="26" r="5" fill="#fbf9ff" stroke="#000807" stroke-width="2.2"/><path d="M22 36l-8 8 8-1M42 36l8 8-8-1M28 42l4 10 4-10" fill="#E69F00" stroke="#000807" stroke-width="2" stroke-linejoin="round"/>`,
  shell: `<path d="M13 38a19 19 0 0 1 38 0l-19 12z" fill="currentColor" stroke="#000807" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 50V19M32 50L20 24M32 50l12-26" stroke="#000807" stroke-width="2" stroke-linecap="round"/>`,
  balloon: `<ellipse cx="32" cy="26" rx="14" ry="16" fill="currentColor" stroke="#000807" stroke-width="2.5"/><path d="M29 42h6l-3 4zM32 46c0 5-4 6 0 10" fill="none" stroke="#000807" stroke-width="2.2" stroke-linecap="round"/>`,
  kite: `<path d="M32 10l15 18-15 20-15-20z" fill="currentColor" stroke="#000807" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 10v38M17 28h30M32 48c-3 4 4 6 2 10" fill="none" stroke="#000807" stroke-width="2"/>`,
  mountain: `<path d="M10 46l16-24 10 14 7-9 11 19z" fill="currentColor" stroke="#000807" stroke-width="2.5" stroke-linejoin="round"/><path d="M21 29l5-7 5 7" fill="#fbf9ff" stroke="#000807" stroke-width="1.8" stroke-linejoin="round"/>`,
  wave: `<path d="M8 30c6-10 14-10 20 0s14 10 20 0 6-6 8-4v20H8z" fill="currentColor" stroke="#000807" stroke-width="2.5" stroke-linejoin="round"/>`,
  trophy: `<path d="M19 15h26v13a13 13 0 0 1-26 0z" fill="currentColor" stroke="#000807" stroke-width="2.5"/><path d="M19 19h-6a6 6 0 0 0 6 10M45 19h6a6 6 0 0 1-6 10M32 41v7M23 50h18" fill="none" stroke="#000807" stroke-width="2.8" stroke-linecap="round"/>`,
}

export function stickerSvg(motif: StickerMotif, color: string, earned: boolean, label: string): string {
  return `<svg class="sticker-svg ${earned ? 'is-earned' : 'is-locked'}" viewBox="0 0 64 64" role="img" aria-label="${escapeHtml(
    earned ? `Sticker ganado: ${label}` : `Sticker por ganar: ${label}`,
  )}" style="color:${earned ? color : 'var(--rule)'}">
    <circle cx="32" cy="32" r="29" fill="${earned ? 'var(--bg)' : 'var(--stage)'}" stroke="${earned ? '#000807' : 'var(--soft)'}" stroke-width="${earned ? 3 : 2}" ${earned ? '' : 'stroke-dasharray="4 4"'}/>
    <g opacity="${earned ? '1' : '0.32'}">${MOTIF_SVG[motif]}</g>
  </svg>`
}
