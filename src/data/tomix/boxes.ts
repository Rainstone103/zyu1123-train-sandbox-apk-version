/**
 * What TOMIX sells, by its number: how many parts there are in a box. Read from
 * the pages of the products on their site in December 2026, which are
 * https://www.tomytec.co.jp/tomix/products/n/1802.html and so on.
 */

/** How many a box holds of each of its sorts. */
const HOLDS: Readonly<Record<string, number>> = {
  // plain track on sleepers of wood
  1801: 4, 1802: 4, 1803: 4, 1804: 4, 1805: 4, 1806: 4, 1099: 2,
  1870: 4, 1853: 4, 1858: 4, 1856: 4, 1852: 4, 1851: 4, 1854: 4, 1855: 4,
  1113: 2, 1112: 2, 1111: 2,
  // on sleepers of concrete
  1011: 4, 1012: 4, 1013: 4, 1014: 4, 1015: 4, 1016: 4,
  1190: 4, 1193: 4, 1198: 4, 1865: 4, 1196: 4, 1864: 4,
  1192: 4, 1197: 4, 1191: 4, 1194: 4, 1195: 4, 1863: 4,
  // on slabs, and the ends of lines
  1047: 4, 1048: 4, 1421: 1, 1428: 1,
  // for two tracks
  1811: 2, 1812: 2, 1881: 2, 1882: 2, 1883: 2,
  1066: 2, 1067: 2, 1168: 2, 1169: 2,
  // points and crossings
  1271: 1, 1272: 1, 1273: 1, 1274: 1, 1231: 1, 1232: 1, 1240: 1,
  1261: 1, 1262: 1, 1278: 1, 1279: 1, 1245: 1, 1246: 1, 1247: 1,
  1321: 1, 1322: 1, 1323: 1, 1324: 1,
  // in a street
  1792: 4, 1793: 4, 1794: 4, 1789: 8, 1798: 1,
  1797: 2, 1796: 2, 1795: 2, 1799: 1,
  // viaducts
  1821: 4, 1822: 4, 1825: 4, 1826: 4,
  1871: 4, 1872: 4, 1873: 4, 1874: 4, 1875: 4, 1876: 4,
  // bridges
  3030: 1, 3031: 1, 3033: 1, 3249: 1, 3250: 1, 3027: 1, 3255: 1, 3256: 1,
  3273: 2, 3274: 2, 3247: 2, 3248: 2, 3264: 2, 3265: 2, 3266: 1, 3267: 1,
  3237: 2, 3238: 1, 3051: 1, 3052: 1, 3257: 1, 3221: 1, 3222: 1,
  // piers, and signals
  3020: 2, 3234: 2, 3235: 8, 3044: 1, 3048: 4,
  5562: 1, 5564: 1,
};

/** The odd lengths for a street come four in a box, two of them alike. */
const MORE: Readonly<Record<string, number>> = { 'S37-WT': 2 };

/** How many there are of a part in the box with this number. */
export const inBox = (no: string, part: string): number => MORE[part] ?? HOLDS[no];

/** The track that lies in the box beside what the box is named after: short lengths with a crossing at right angles, and the curve that follows small points. */
const [SMALL_POINTS, SHORT, SHORT_IN_STREET] = [{ 'C140-30': 1 }, { S33: 4, 'S18.5': 4 }, { 'S47.5-WT': 2, 'S37-WT': 4, 'S18.5-WT': 2 }];
export const WITH_TRACK: Readonly<Record<string, Readonly<Record<string, number>>>> = { 1231: SMALL_POINTS, 1232: SMALL_POINTS, 1324: SHORT, 1799: SHORT_IN_STREET };

/** The bridges in whose boxes there are two piers for each of them. */
export const WITH_PIERS: ReadonlySet<string> = new Set([
  '3030', '3031', '3033', '3027', '3255', '3256', '3273', '3274', '3266', '3267', '3051', '3052', '3257', '3221', '3222',
]);

/**
 * The piers, which grow by 5 mm from one to the next. For one track there is a
 * step under the first joint of a slope, a set of P1 to P10, and more of P10,
 * which is as high as a viaduct. For two there is a set from DS to D9, and
 * those as high as a viaduct.
 */
export const PIERS = { one: { step: '3020', slope: '3234', top: '3235' }, two: { slope: '3044', top: '3048' } } as const;

/** What the signals on the table are drawn after, by their kind. */
export const SIGNAL_BOXES: Readonly<Record<string, string>> = { signal: '5564', 'signal-home': '5562' };
