/** Can artwork for each beer, keyed by beer id (see beers.ts). */
import type { ImageMetadata } from 'astro';
import crypticJuice from '../assets/can-cryptic-juice.webp';
import acidReign from '../assets/can-acid-reign.webp';
import acidSplash from '../assets/can-acid-splash.webp';
import ghoulishBrew from '../assets/can-ghoulish-brew.webp';
import deadShogun from '../assets/can-dead-shogun.webp';
import deadCanter from '../assets/can-dead-canter.webp';
import boneshaker from '../assets/can-boneshaker.webp';
import graveyardShift from '../assets/can-graveyard-shift.webp';
import hallowedHaze from '../assets/can-hallowed-haze.webp';
import krampusnacht from '../assets/can-krampusnacht.webp';
import nightmare from '../assets/can-nightmare.webp';

export const beerImages: Record<string, ImageMetadata> = {
  'cryptic-juice': crypticJuice,
  'acid-reign': acidReign,
  'acid-splash': acidSplash,
  'ghoulish-brew': ghoulishBrew,
  'dead-shogun': deadShogun,
  'dead-canter': deadCanter,
  boneshaker,
  'graveyard-shift': graveyardShift,
  'hallowed-haze': hallowedHaze,
  krampusnacht,
  nightmare,
};
