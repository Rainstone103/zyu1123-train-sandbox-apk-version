import type { Livery } from '../../../../data/trains';
import type { BogieStyle, Car } from '../../kit';
import { TR23, oldCoach } from '../coaches';
import { armyWagon, railWagon, timberWagon } from './chiki';
import { containerWagon } from './containers';
import { hoki } from './hoki';
import { ku } from './ku';
import { seki } from './seki';
import { taki } from './taki';
import { toki } from './toki';
import { LONE_AXLE } from './twoAxle';
import { wamu } from './wamu';
import { yo } from './yo';

/** Under the container wagons: a frame of bars, as a goods wagon's always were. */
const ARCH_BOGIE: BogieStyle = { base: 12.7, wheel: 2.87, frame: 'arch' };
/** Under the wagons whose bogies are cast, with the springs in an opening. */
const CAST_BOGIE: BogieStyle = { base: 12.7, wheel: 2.7, frame: 'freight' };
/** The same with the larger wheels and the shorter base of older ones. */
const OLD_BOGIE: BogieStyle = { base: 11, wheel: 2.87, frame: 'freight' };

/** The coach that soldiers travel in. */
const BROWN: Livery = { id: 'brown', name: '', body: '#5d4334', number: 1109 };

/** The goods wagons of Japan by the names of their models, and what each of them runs on. */
const WAGONS: Record<string, [build: () => Car, bogie: BogieStyle]> = {
  'container-0': [() => containerWagon(0), ARCH_BOGIE],
  'container-1': [() => containerWagon(1), ARCH_BOGIE],
  'container-2': [() => containerWagon(2), ARCH_BOGIE],
  'container-3': [() => containerWagon(3), ARCH_BOGIE],
  'taki-green': [() => taki('green'), CAST_BOGIE],
  'taki-blue': [() => taki('blue'), CAST_BOGIE],
  seki: [seki, OLD_BOGIE],
  'wamu-brown': [() => wamu('brown'), LONE_AXLE],
  'wamu-blue': [() => wamu('blue'), LONE_AXLE],
  'toki-tubes': [() => toki('tubes'), OLD_BOGIE],
  'toki-sheet': [() => toki('sheet'), OLD_BOGIE],
  hoki: [hoki, OLD_BOGIE],
  timber: [timberWagon, OLD_BOGIE],
  rails: [railWagon, CAST_BOGIE],
  'ku-orange': [() => ku('orange'), CAST_BOGIE],
  'ku-tricolour': [() => ku('tricolour'), CAST_BOGIE],
  yo: [yo, LONE_AXLE],
  'army-coach': [() => oldCoach('oha35', BROWN, false), TR23],
  'army-tank': [() => armyWagon('tank'), OLD_BOGIE],
  'army-carrier': [() => armyWagon('carrier'), OLD_BOGIE],
  'army-lorry': [() => armyWagon('lorry'), OLD_BOGIE],
  'army-stores': [() => armyWagon('stores'), OLD_BOGIE],
};

export const wagon = (model: string): Car => WAGONS[model][0]();
export const wagonBogie = (model: string): BogieStyle => WAGONS[model][1];
