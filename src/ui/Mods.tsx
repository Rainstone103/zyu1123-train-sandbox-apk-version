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
  const aiSandbox = useTaste((s) => s.aiSandbox);
  const wallpaper = useTaste((s) => s.wallpaper);
  const headTurn = useTaste((s) => s.headTurn);
  const setAutoSnap = useTaste((s) => s.setAutoSnap);
  const setNoCollision = useTaste((s) => s.setNoCollision);
  const setAiSandbox = useTaste((s) => s.setAiSandbox);
  const setWallpaper = useTaste((s) => s.setWallpaper);
  const setHeadTurn = useTaste((s) => s.setHeadTurn);
  return (
    <Slip name="模组" title="无碰撞、自动吸附、AI 沙盘、壁纸、驾驶室转头">
      <section className="setting">
        <h3>模组开关</h3>
        <div className="segmented wide" role="group" aria-label="模组开关">
          <Toggle label="无碰撞" on={noCollision} set={setNoCollision} />
          <Toggle label="自动吸附" on={autoSnap} set={setAutoSnap} />
          <Toggle label="AI沙盘" on={aiSandbox} set={setAiSandbox} />
          <Toggle label="壁纸" on={wallpaper} set={setWallpaper} />
          <Toggle label="驾驶室转头" on={headTurn} set={setHeadTurn} />
        </div>
        <p>
          {noCollision ? '组件可以重叠放下' : '组件会避开别的东西'}；{autoSnap ? '额外的同长宽组件对齐已打开' : '只保留原有的轨道端口、道路端头与贴边吸附，额外的同长宽对齐已关闭'}
        </p>
      </section>
      {wallpaper && (
        <section className="setting">
          <h3>实时壁纸</h3>
          <LiveWallpaperButtons />
        </section>
      )}
    </Slip>
  );
}
