import { useTaste } from '../app/taste';
import { useDispatcher } from '../app/dispatcher';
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
  const wallpaper = useTaste((s) => s.wallpaper);
  const livingCity = useTaste((s) => s.livingCity);
  const dispatcher = useTaste((s) => s.dispatcher);
  const setAutoSnap = useTaste((s) => s.setAutoSnap);
  const setNoCollision = useTaste((s) => s.setNoCollision);
  const setLivingCity = useTaste((s) => s.setLivingCity);
  const setDispatcher = useTaste((s) => s.setDispatcher);
  return (
    <Slip name="模组" title="无碰撞、自动吸附、活城市、调度员、实时壁纸" closeOnBlank>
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
        <h3>活城市</h3>
        <div className="segmented wide" role="group" aria-label="活城市">
          <Toggle label="活城市" on={livingCity} set={setLivingCity} />
        </div>
        <p>{livingCity ? '造景里的车、船和行人会在运转模式中活动；低端机不启用，精细画质掉帧时依次暂停行人、船、车。' : '车、船和行人保持原样。'}</p>
      </section>
      <section className="setting">
        <h3>调度员</h3>
        <div className="segmented wide" role="group" aria-label="调度员">
          <Toggle label="调度员" on={dispatcher} set={setDispatcher} />
        </div>
        <p>{dispatcher ? '时刻表按停站顺序、停站时间和折返/入库动作自动运行车辆（GOA4）。关闭后立即交回手动（GOA2）。' : '不启用调度员；车辆保持原生手动控制。'}</p>
        {dispatcher && <button className="btn quiet small" onClick={() => useDispatcher.getState().setOpen(true)}>打开调度员面板</button>}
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
