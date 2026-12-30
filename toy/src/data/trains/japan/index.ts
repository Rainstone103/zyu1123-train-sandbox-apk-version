import type { TrainType } from '../kinds';
import { COMMUTER } from './commuter';
import { DIESEL } from './diesel';
import { EXPRESS } from './express';
import { HAULED } from './hauled';
import { SHINKANSEN } from './shinkansen';

/** The trains of Japan, group after group in the order that the train shed has them in. */
export const JAPAN: TrainType[] = [...SHINKANSEN, ...EXPRESS, ...COMMUTER, ...DIESEL, ...HAULED];
