import { bakery, butcher, coffee, fishmonger, greengrocer, izakaya, ramen, riceShop, soba, sushi } from './food';
import { type Site, choose, pick } from '../kit/site';
import { barber, bathHouse, bicycleShop, bookshop, chemist, florist } from './trades';

/** The shops of a street, by what they sell. */
export const SHOPS = {
  greengrocer, fishmonger, butcher, riceShop, bakery, coffee, soba, ramen, izakaya, sushi, chemist, bookshop, florist, barber, bicycleShop, bathHouse,
} satisfies Record<string, () => Site>;

export type ShopName = keyof typeof SHOPS;

/**
 * Once there were only six signs: books, coffee, rice, medicine, a barber and
 * sake. A table that was saved then keeps the trades it had, or gets others
 * that are akin to them.
 */
const TRADES: readonly (readonly ShopName[])[] = [
  ['bookshop', 'bookshop', 'florist', 'bicycleShop'],
  ['coffee', 'coffee', 'bakery', 'bakery'],
  ['riceShop', 'greengrocer', 'greengrocer', 'soba'],
  ['chemist', 'chemist', 'butcher', 'fishmonger'],
  ['barber', 'barber', 'bicycleShop', 'bathHouse'],
  ['izakaya', 'izakaya', 'ramen', 'sushi'],
];

export const shopFor = (variant: number): ShopName => choose(TRADES[Math.floor(pick(variant, 3) * TRADES.length)], variant, 4);
