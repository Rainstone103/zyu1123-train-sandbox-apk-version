import { paint } from '../../drawing/ink';

/** The paints of what most vehicles have alike. */
export const M = {
  roof: paint('#85837b'),
  light: paint('#b3b6b4'), // ventilators, coolers
  insulator: paint('#dcd9cc'),
  steel: paint('#55504a', 'bare'), // too thin to be more than a line
  bright: paint('#c9cdcf', 'bare'), // rods, hand rails
  dark: paint('#77736b'), // underfloor gear
  bogie: paint('#7d786f'),
  tyre: paint('#a7a298', 'bare'),
  grille: paint('#4c4842', 'bare'),
  bellows: paint('#817c73'),
  black: paint('#615d57'),
  hood: paint('#b3aea2'), // the covers between streamlined cars
  brass: paint('#b8923f', 'bare'),
} as const;
