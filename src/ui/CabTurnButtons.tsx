import { useStore } from '../app/store';
import { useTaste } from '../app/taste';
import { useCabTurn } from '../app/cabTurn';

/** Three fixed cabin headings: left 90°, straight, right 90°. Only while the front window is in use. */
export function CabTurnButtons() {
  const inCab = useStore((s) => s.seat === 'cab');
  const enabled = useTaste((s) => s.cabRotate);
  const turn = useCabTurn((s) => s.turn);
  const setTurn = useCabTurn((s) => s.setTurn);
  if (!inCab || !enabled) return null;
  return (
    <div className="panel cab-aim" role="group" aria-label="车头视角方向">
      <button className="btn" aria-pressed={turn === 1} onClick={() => setTurn(1)} title="车头向左转 90°">
        左转90°
      </button>
      <button className="btn" aria-pressed={turn === 0} onClick={() => setTurn(0)} title="车头回正">
        回正
      </button>
      <button className="btn" aria-pressed={turn === -1} onClick={() => setTurn(-1)} title="车头向右转 90°">
        右转90°
      </button>
    </div>
  );
}
