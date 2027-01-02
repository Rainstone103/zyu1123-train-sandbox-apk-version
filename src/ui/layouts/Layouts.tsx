import { type Drawer as DrawerId, useStore } from '../../app/store';
import { Drawer } from '../Drawer';
import { nativeOnly } from '../../app/nativeMode';
import { SIMPLE_BUILD } from '../../app/variant';
import { useTaste } from '../../app/taste';
import { AiLayouts } from './AiLayouts';
import { MyLayouts } from './MyLayouts';
import { Samples } from './Samples';

const SHELVES: { id: DrawerId; name: string; about: string }[] = [
  { id: 'mine', name: '我的布局', about: '每张都连车一起存着，点一张铺到桌上' },
  { id: 'ai', name: 'AI沙盘', about: 'AI 模型设计的沙盘；点一张铺到桌上，原来的布局可以用“撤销”找回来' },
  { id: 'samples', name: '示例布局', about: '点一张铺到桌上，连车一起换好。原来的布局可以用“撤销”找回来' },
];

/** All the layouts there are to put up: one's own, and those that come with the app. */
export function Layouts() {
  const drawer = useStore((s) => s.drawer);
  const toggleDrawer = useStore((s) => s.toggleDrawer);
  const aiSandbox = useTaste((s) => s.aiSandbox);
  const shelves = SIMPLE_BUILD || nativeOnly.on || !aiSandbox ? SHELVES.filter(({ id }) => id !== 'ai') : SHELVES;
  const open = shelves.find(({ id }) => id === drawer) ?? shelves[0];
  return (
    <Drawer name="layouts" title="布局" about={open.about}>
      <div className="segmented wide" role="tablist" aria-label="哪些布局">
        {shelves.map(({ id, name }) => (
          <button key={id} role="tab" aria-selected={id === open.id} onClick={() => id === open.id || toggleDrawer(id)}>
            {name}
          </button>
        ))}
      </div>
      {open.id === 'mine' ? <MyLayouts /> : open.id === 'ai' ? <AiLayouts /> : <Samples />}
    </Drawer>
  );
}
