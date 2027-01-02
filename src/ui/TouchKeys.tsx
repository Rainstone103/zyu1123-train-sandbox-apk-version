import { useStore } from '../app/store';
import { useCabLook } from '../app/cabLook';

/** Whether this page is running inside the Android shell that has no keyboard to do these with. */
const android = typeof (globalThis as { AndroidBridge?: unknown }).AndroidBridge !== 'undefined';

/**
 * The keys that a touch screen has not got, as buttons: turn and flip what is in hand, put it down, and delete what is selected.
 * A keyboard, or the Android shell, does the same with R, F, Esc and Delete.
 */
export function TouchKeys() {
  const tool = useStore((s) => s.tool);
  const selected = useStore((s) => s.selected);
  const placing = useStore((s) => s.placingTrain);
  const seat = useStore((s) => s.seat);
  const turned = useCabLook((s) => s.turned);
  const recenter = useCabLook((s) => s.recenter);
  if (!android) return null;
  const holding = tool.type === 'place' || tool.type === 'scenery';
  const cabTurned = seat === 'cab' && turned;
  if (!holding && !selected && !placing && !cabTurned) return null;
  const { turn, flip, cancel, deleteSelected } = useStore.getState();
  return (
    <div className="touch-keys panel" role="toolbar" aria-label="操作">
      {cabTurned && (
        <button className="btn quiet" onClick={recenter} title="把视线转回正前方">
          回正
        </button>
      )}
      {holding && (
        <button className="btn quiet" onClick={() => turn(1)} title="旋转手里的零件（R）">
          旋转
        </button>
      )}
      {tool.type === 'place' && (
        <button className="btn quiet" onClick={flip} title="换一端（F）">
          换端
        </button>
      )}
      {selected && !holding && (
        <button className="btn danger" onClick={deleteSelected} title="删除选中的东西（Delete）">
          删除
        </button>
      )}
      {(holding || selected || placing) && (
        <button className="btn quiet" onClick={cancel} title="放下手里的零件，或取消选择（Esc）">
          放下
        </button>
      )}
    </div>
  );
}
