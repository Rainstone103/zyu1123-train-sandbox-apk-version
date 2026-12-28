import { type TrainType, multipleUnit } from '../kinds';

/** A middle car, 25.65 m from coupler to coupler with 17.8 m between its pivots. */
const MIDDLE = { length: 157.2, width: 21, insets: [23, 23] } as const;

/** The standard trains of the 2010s: the first whose every part was designed in China. */
export const FUXING: TrainType[] = [
  {
    id: 'cr400af',
    name: 'CR400AF 复兴号',
    family: '动车组',
    since: 2017,
    maxSpeedKmh: 350,
    scale: 160,
    about: '青岛造的“红神龙”：银灰车身，一道红线贴着窗带向前，到车头展开成一片红。2017 年 6 月 26 日与 CR400BF 一起在京沪高铁首发，这一列是 8 节的 2064 号。',
    gap: 3.1,
    cars: { min: 2, max: 8, usual: 4 },
    liveries: [{ id: 'red', name: '红神龙', body: '#b3303a', number: 2064 }],
    units: multipleUnit({ model: 'cab', length: 170.8, width: 21, insets: [36.6, 23] }, MIDDLE, ['mid', 'pan', 'mid', 'mid', 'pan', 'mid']),
  },
  {
    id: 'cr400bf',
    name: 'CR400BF 复兴号',
    family: '动车组',
    since: 2017,
    maxSpeedKmh: 350,
    scale: 160,
    about: '长春造的“金凤凰”：白色车身，黑色面罩描着金边，驾驶室侧窗外是一片金叶。2017 年起在京沪高铁上跑，时速 350 公里。',
    gap: 3.1,
    cars: { min: 2, max: 8, usual: 4 },
    liveries: [{ id: 'gold', name: '金凤凰', body: '#bf7f38', number: 5033 }],
    units: multipleUnit({ model: 'cab', length: 170.8, width: 21, insets: [36.6, 23] }, MIDDLE, ['mid', 'pan', 'mid', 'mid', 'pan', 'mid']),
  },
];
