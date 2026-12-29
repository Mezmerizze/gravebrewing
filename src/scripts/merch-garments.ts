/**
 * Garment silhouettes for the merch rail, as SVG path data in a 240 x 300 box.
 * Shared by the CSS/SVG rail (Merch.astro) and the three.js rail (merch-rail.ts)
 * so both draw exactly the same clothes.
 */
export type Cut = 'tee' | 'long' | 'crew' | 'hoodie';

export type Print =
  | { kind: 'photo' }
  | { kind: 'logo'; ink: string }
  | { kind: 'skull'; ink: string; line: string }
  | { kind: 'words'; ink: string; lines: string[]; small?: string }
  | { kind: 'knit'; ink: string; line: string };

export interface PieceData {
  fabric: string;
  cut: Cut;
  price: number;
  print: Print;
}

export const neck = (cut: Cut) =>
  cut === 'crew' || cut === 'hoodie' ? { l: 100, r: 140, dip: 30 } : { l: 96, r: 144, dip: 36 };

/** Outline of the garment. `dip` overrides how low the neckline drops (the back sits higher). */
export const body = (cut: Cut, dip?: number) => {
  const n = neck(cut);
  const top = `M${n.l} 14 Q120 ${dip ?? n.dip} ${n.r} 14 L186 24`;
  if (cut === 'tee')
    return `${top} Q206 40 234 82 L206 104 L192 88 L194 292 Q120 298 46 292 L48 88 L34 104 L6 82 Q34 40 54 24 Z`;
  return `${top} Q206 34 216 70 Q226 150 230 262 L204 266 Q200 170 192 100 L194 292 Q120 298 46 292 L48 100 Q40 170 36 266 L10 262 Q14 150 24 70 Q34 34 54 24 Z`;
};

export const neckHole = (cut: Cut) => {
  const n = neck(cut);
  return `M${n.l} 14 Q120 24 ${n.r} 14 Q120 ${n.dip} ${n.l} 14 Z`;
};

export const HOOD_FRONT = 'M78 26 Q82 2 120 2 Q158 2 162 26 Q154 64 120 66 Q86 64 78 26 Z';
export const HOOD_OPENING = 'M94 22 Q120 8 146 22 Q140 52 120 54 Q100 52 94 22 Z';
export const POCKET = 'M64 198 L176 198 L188 262 L52 262 Z';
export const CUFFS = 'M229 248 L230 262 L204 266 L203 252 Z M11 248 L10 262 L36 266 L37 252 Z';
export const HEM = 'M47 276 Q120 282 193 276 L194 292 Q120 298 46 292 Z';
export const FOLDS = 'M92 140 Q96 210 88 286 M150 120 Q146 200 154 288';
