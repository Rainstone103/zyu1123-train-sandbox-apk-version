import { useEffect, useMemo, useState } from 'react';
import { useDispatcher, type DispatchStop } from '../app/dispatcher';
import { useStore } from '../app/store';
import { useTaste } from '../app/taste';
import { stationsOf } from '../app/dispatchPlatforms';

const blank = (index: number) => ({ station: `车站 ${index + 1}`, code: String(index + 1), track: `股道 ${index + 1}` });

/** A dwell field that can be emptied while typing; an empty field means zero when it is left. */
function Dwell({ value, onChange }: { value: number; onChange: (seconds: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <input
      type="text"
      inputMode="decimal"
      title="停站秒数"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value.trim() !== '' && Number.isFinite(n)) onChange(Math.max(0, n));
      }}
      onBlur={() => {
        if (text.trim() === '') {
          onChange(0);
          setText('0');
        } else {
          const n = Math.max(0, Number(text) || 0);
          onChange(n);
          setText(String(n));
        }
      }}
    />
  );
}

/** Names for every platform and its track, and the timetable that drives each train. */
export function DispatcherPanel() {
  const scenery = useStore((s) => s.layout.scenery);
  const trains = useStore((s) => s.trains);
  const mode = useStore((s) => s.mode);
  const names = useDispatcher((s) => s.names);
  const plans = useDispatcher((s) => s.plans);
  const stored = useDispatcher((s) => s.stored);
  const running = useDispatcher((s) => s.running);
  const platforms = useMemo(() => stationsOf(scenery), [scenery]);
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => {
    if (selected !== null && !trains.some(({ id }) => id === selected)) setSelected(trains[0]?.id ?? null);
    else if (selected === null && trains.length) setSelected(trains[0].id);
  }, [trains, selected]);
  const plan = selected === null ? undefined : plans[selected];
  const stops = plan?.stops ?? [];
  const edit = (next: DispatchStop[]): void => {
    if (selected !== null) useDispatcher.getState().setPlan(selected, { stops: next });
  };
  const addStop = (): void => {
    const platform = platforms[0];
    if (!platform) return;
    edit([...stops, { platformId: platform.id, dwell: 15, action: 'stop' }]);
  };
  const out = (id: string): void => {
    const item = useDispatcher.getState().stored.find((one) => one.id === id);
    if (!item) return;
    const before = new Set(useStore.getState().trains.map(({ id: train }) => train));
    useStore.getState().addTrain(item.type);
    const after = useStore.getState().trains.find(({ id: train }) => !before.has(train));
    if (after) {
      useDispatcher.getState().takeFromShed(item.id);
      useDispatcher.getState().setPlan(after.id, item.plan);
      setSelected(after.id);
    }
  };
  return (
    <div className="dispatch">
      <section className="setting">
        <h3>站台 / 股道</h3>
        <div className="dispatch-list">
          {platforms.map((platform, i) => {
            const name = { ...blank(i), ...(names[platform.id] ?? {}) };
            const change = (patch: Partial<typeof name>): void => useDispatcher.getState().setName(platform.id, patch);
            return (
              <div className="dispatch-name" key={platform.id}>
                <input value={name.station} placeholder={`车站 ${i + 1}`} onChange={(e) => change({ station: e.target.value })} />
                <input value={name.code} placeholder="编号" onChange={(e) => change({ code: e.target.value })} />
                <input value={name.track} placeholder={`股道 ${i + 1}`} onChange={(e) => change({ track: e.target.value })} />
              </div>
            );
          })}
          {!platforms.length && <p>桌上还没有车站。</p>}
        </div>
      </section>

      <section className="setting">
        <h3>时刻表</h3>
        {trains.length > 0 ? (
          <>
            <select value={selected ?? ''} onChange={(e) => setSelected(Number(e.target.value))}>
              {trains.map(({ id }) => (
                <option key={id} value={id}>
                  列车 {id}
                </option>
              ))}
            </select>
            <div className="dispatch-stops">
              {stops.map((stop, i) => (
                <div className="dispatch-stop" key={i}>
                  <select
                    value={stop.platformId}
                    onChange={(e) => edit(stops.map((one, j) => (j === i ? { ...one, platformId: e.target.value } : one)))}
                  >
                    {platforms.map((platform, j) => (
                      <option key={platform.id} value={platform.id}>
                        {names[platform.id]?.station || `车站 ${j + 1}`}
                      </option>
                    ))}
                  </select>
                  <Dwell
                    value={stop.dwell}
                    onChange={(dwell) => edit(stops.map((one, j) => (j === i ? { ...one, dwell } : one)))}
                  />
                  <select
                    value={stop.action}
                    onChange={(e) => edit(stops.map((one, j) => (j === i ? { ...one, action: e.target.value as DispatchStop['action'] } : one)))}
                  >
                    <option value="stop">停</option>
                    <option value="turnback">折返</option>
                    <option value="shed">入库</option>
                  </select>
                  <button className="btn quiet small" title="删除这一站" onClick={() => edit(stops.filter((_, j) => j !== i))}>
                    ×
                  </button>
                </div>
              ))}
              {!stops.length && <p>还没有停站。</p>}
            </div>
            <div className="dispatch-tools">
              <button className="btn quiet small" onClick={addStop} disabled={!platforms.length}>
                + 停站
              </button>
              <button className="btn small" aria-pressed={running} onClick={() => useDispatcher.getState().setRunning(!running)} disabled={!stops.length || (mode !== 'run' && !running)}>
                {running ? '停止调度' : '开始调度'}
              </button>
            </div>
            <p>按顺序到站、停站；停站秒数后继续。折返会把方向反过来，入库会把列车开进空着的存车线或车房（自动扳道岔、自动转车台），不会再收回车辆。运行中所有车按 GOA4 自动控制；下一站若在反方向，请在前一站设置折返，自动运行不会反复掉头。{mode !== 'run' && ' 先切到“运转”再开始调度。'}</p>
          </>
        ) : (
          <p>先往桌上放一列车。</p>
        )}
      </section>

      {stored.length > 0 && (
        <section className="setting">
          <h3>车库里的调度</h3>
          <div className="dispatch-stored">
            {stored.map((item) => (
              <div key={item.id} className="dispatch-stored-row">
                <span>{item.type} · {item.plan.stops.length} 站</span>
                <button className="btn quiet small" onClick={() => out(item.id)}>
                  出库
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="dispatch-tools">
        <button className="btn quiet small" onClick={() => useDispatcher.getState().clear()}>
          删除调度表
        </button>
      </div>
    </div>
  );
}

/** A top-bar button that opens the dispatcher editor. */
export function DispatcherButton() {
  const on = useTaste((s) => s.dispatcher);
  if (!on) return null;
  return (
    <button className="btn" onClick={() => useDispatcher.getState().setOpen(true)} title="站台股道、时刻表与自动运行（GOA4）">
      调度员
    </button>
  );
}

/** The same editor as a panel that is never hidden behind the top bar or the controller. */
export function DispatcherWindow() {
  const open = useDispatcher((s) => s.open);
  if (!open) return null;
  return (
    <div
      className="dispatch-modal"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) useDispatcher.getState().setOpen(false);
      }}
    >
      <section className="panel dispatch-window" aria-label="调度员">
        <div className="dispatch-head">
          <h2>调度员</h2>
          <button className="btn quiet small" onClick={() => useDispatcher.getState().setOpen(false)}>
            关闭
          </button>
        </div>
        <DispatcherPanel />
      </section>
    </div>
  );
}
