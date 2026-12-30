import type { SceneryLabel } from '.';

/**
 * What stands only in China. What there is there as well, such as a platform or a taxi, lies on the other shelves, and is as it is in
 * China wherever it is put down among these.
 */
export const CHINESE: readonly SceneryLabel[] = [
  { kind: 'archway-cn', name: '牌楼', detail: '路能从中间过' },
  { kind: 'gate-tower-cn', name: '城门楼', detail: '路能从门洞里过' },
  { kind: 'pagoda-cn', name: '砖塔' },
  { kind: 'pavilion-cn', name: '凉亭' },
  { kind: 'stone-lion-cn', name: '石狮子', detail: '大门口一边放一只' },
  { kind: 'courtyard-cn', name: '四合院' },

  { kind: 'house-cn', name: '随便一栋', detail: '六种小院里随机挑' },
  { kind: 'house-cn', name: '白墙黛瓦', detail: '南方的老房子，两头是马头墙', looks: ['whitewashed'] },
  { kind: 'house-cn', name: '红砖小院', detail: '北方农家，院里有棵柿子树', looks: ['brickFarm'] },
  { kind: 'house-cn', name: '瓷砖小楼', looks: ['tiled'] },
  { kind: 'house-cn', name: '土墙老屋', looks: ['earthen'] },
  { kind: 'house-cn', name: '小洋楼', looks: ['villa'] },
  { kind: 'house-cn', name: '吊脚楼', detail: '山里的木楼，底下养猪放柴', looks: ['stilts'] },
  { kind: 'row-house-cn', name: '青砖平房' },
  { kind: 'flats-cn', name: '居民楼' },

  { kind: 'building-cn', name: '随便一家', detail: '八种小店里随机挑' },
  { kind: 'shops-cn', name: '沿街店铺', detail: '面馆、理发店、五金店和水果店连成一排' },
  { kind: 'building-cn', name: '饺子馆', looks: ['dumplings'] },
  { kind: 'building-cn', name: '火锅店', looks: ['hotpot'] },
  { kind: 'building-cn', name: '早点铺', looks: ['breakfast'] },
  { kind: 'building-cn', name: '茶庄', looks: ['tea'] },
  { kind: 'building-cn', name: '药房', looks: ['chemist'] },
  { kind: 'building-cn', name: '小超市', looks: ['grocer'] },
  { kind: 'building-cn', name: '文具店', looks: ['stationer'] },
  { kind: 'building-cn', name: '照相馆', looks: ['photographer'] },
  { kind: 'news-stand-cn', name: '报刊亭' },

  { kind: 'station-cn', name: '大站房', detail: '正面朝广场，背面朝站台' },
  { kind: 'halt-cn', name: '小站房', detail: '一天只停两趟车的小站。正面朝街，背面朝站台' },
  { kind: 'water-tower-cn', name: '红砖水塔' },
];
