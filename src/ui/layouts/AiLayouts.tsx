import { useStore } from '../../app/store';
import { AI_LAYOUTS } from '../../data/aiLayouts';
import { LayoutMap } from './LayoutMap';
import { usePlan } from './plans';

/** AI-designed sandbox layouts, each with a plan of it when it has been drawn. */
export function AiLayouts() {
  const loadAi = useStore((s) => s.loadAi);
  return (
    <div className="cards">
      {AI_LAYOUTS.map((one) => (
        <AiCard key={one.id} id={one.id} name={one.name} about={one.about} load={() => loadAi(one.id)} />
      ))}
    </div>
  );
}

function AiCard({ id, name, about, load }: { id: string; name: string; about: string; load(): void }) {
  const one = AI_LAYOUTS.find((entry) => entry.id === id)!;
  const plan = usePlan(one.data);
  return (
    <button className="card" onClick={load}>
      <LayoutMap map={plan?.map ?? { board: one.data.board, paths: [] }} trains={plan?.trains} />
      <span className="card-name">{name}</span>
      <span className="card-line">
        {plan?.trains.map(({ name: train, colour }, i) => (
          <span key={i} className="card-train">
            <i className="swatch" style={{ background: colour }} />
            {train}
          </span>
        ))}
        <span className="card-train">轨道 {one.data.pieces.length} 块</span>
      </span>
      <span className="card-about">{about}</span>
    </button>
  );
}
