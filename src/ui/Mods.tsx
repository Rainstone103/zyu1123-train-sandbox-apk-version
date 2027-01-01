import { useTaste } from '../app/taste';
import { Slip } from './Slip';
import { LiveWallpaperButtons } from './LiveWallpaperButtons';

/** A switch that is kept for the next time, and remembers which way it was left. */
function Toggle({ label, on, set }: { label: string; on: boolean; set(on: boolean): void }) {
  return (
    <button aria-pressed={on} onClick={() => set(!on)}>
      {label}
    </button>
  );
}

/** What is not drawing: the ways of placing, how large the table may be, and the phone wallpaper controls. */
export function Mods() {
  const autoSnap = useTaste((s) => s.autoSnap);
  const noCollision = useTaste((s) => s.noCollision);
  const largeMap = useTaste((s) => s.largeMap);
  const cabRotate = useTaste((s) => s.cabRotate);
  const setAutoSnap = useTaste((s) => s.setAutoSnap);
  const setNoCollision = useTaste((s) => s.setNoCollision);
  const setLargeMap = useTaste((s) => s.setLargeMap);
  const setCabRotate = useTaste((s) => s.setCabRotate);
  return (
    <Slip name="模组" title="无碰撞、自动吸附、大地图 mod、车头旋转 mod、壁纸">
      <section className="setting">
        <h3>高级设置</h3>
        <div className="segmented wide" role="group" aria-label="高级设置">
          <Toggle label="无碰撞" on={noCollision} set={setNoCollision} />
          <Toggle label="自动吸附" on={autoSnap} set={setAutoSnap} />
        </div>
        <p>
          {noCollision ? '组件可以重叠放下' : '组件会避开别的东西'}；{autoSnap ? '额外的同长宽组件对齐已打开' : '只保留原有的轨道端口、道路端头与贴边吸附，额外的同长宽对齐已关闭'}
        </p>
      </section>
      <section className="setting">
        <h3>大地图 mod</h3>
        <div className="segmented wide" role="group" aria-label="大地图 mod">
          <button aria-pressed={!largeMap} onClick={() => setLargeMap(false)}>
            关闭
          </button>
          <button aria-pressed={largeMap} onClick={() => setLargeMap(true)}>
            打开
          </button>
        </div>
        <p>{largeMap ? '桌面最大可达 9600 × 9600 mm。' : '桌面最大可达 4800 × 4800 mm；打开可到 9600 × 9600 mm。'}</p>
      </section>
      <section className="setting">
        <h3>车头旋转 mod</h3>
        <div className="segmented wide" role="group" aria-label="车头旋转 mod">
          <button aria-pressed={!cabRotate} onClick={() => setCabRotate(false)}>
            关闭
          </button>
          <button aria-pressed={cabRotate} onClick={() => setCabRotate(true)}>
            打开
          </button>
        </div>
        <p>{cabRotate ? '车头视角显示左转90°、回正、右转90°按钮。' : '车头视角只保留原来的左右拖动微调（±20°）。'}</p>
      </section>
      <section className="setting">
        <h3>实时壁纸</h3>
        <LiveWallpaperButtons />
      </section>
    </Slip>
  );
}
