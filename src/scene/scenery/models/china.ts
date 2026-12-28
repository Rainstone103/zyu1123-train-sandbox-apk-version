import type { Kinds } from '../kit/site';
import { OLD_CHINA } from './china-old';
import { CHINA_SHOPS } from './china-shops';
import { CHINA_TOWN } from './china-town';
import { CHINA_VILLAGE } from './china-village';

/** What there is only in China. */
export const CHINA: Kinds = { ...CHINA_TOWN, 'building-cn': CHINA_SHOPS, ...CHINA_VILLAGE, ...OLD_CHINA };
