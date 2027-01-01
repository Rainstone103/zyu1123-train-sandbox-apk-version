import { parseSave, type SaveData } from '../core/save';
import lujiang from './ai-layouts/澜江云岭.json?raw';
import huguang from './ai-layouts/湖光矿影.json?raw';
import wugang from './ai-layouts/雾港夕照.json?raw';
import chaojia from './ai-layouts/潮岬盐田·三角潮环.json?raw';
import yunjia from './ai-layouts/云岬茶港.json?raw';

export interface AiLayout {
  id: string;
  name: string;
  /** Who made it, for the card. */
  about: string;
  data: SaveData;
}

const sources: { id: string; name: string; about: string; raw: string }[] = [
  { id: 'ai:lujiang', name: '澜江云岭', about: 'AI 设计赛 · moonshot / kimi-k3.2-flash', raw: lujiang },
  { id: 'ai:huguang', name: '湖光矿影', about: 'AI 设计赛 · qwen / qwen3.8-flash', raw: huguang },
  { id: 'ai:wugang', name: '雾港夕照', about: 'AI 设计赛 · seedcode / seedcode-v1', raw: wugang },
  { id: 'ai:chaojia', name: '潮岬盐田·三角潮环', about: 'AI 设计赛 · tencent / hy4', raw: chaojia },
  { id: 'ai:yunjia', name: '云岬茶港', about: 'AI 设计赛 · deepseek-v4.1-flash-1214（早期作品）', raw: yunjia },
];

/** The AI-designed layouts shipped with this build. */
export const AI_LAYOUTS: readonly AiLayout[] = sources.flatMap(({ raw, ...one }) => {
  const data = parseSave(raw);
  return data ? [{ ...one, data }] : [];
});

export const aiLayoutById = (id: string): AiLayout | undefined => AI_LAYOUTS.find((one) => one.id === id);
