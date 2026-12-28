import { useStore } from '../../app/store';
import { LayoutMap } from './LayoutMap';
import { samplePlans } from './plans';

/** The layouts that come with the app, each with a plan of it. */
export function Samples() {
  const loadSample = useStore((s) => s.loadSample);
  return (
    <div className="cards">
      {samplePlans().map(({ sample, plan: { layout, trains } }) => (
        <button key={sample.id} className="card" onClick={() => loadSample(sample.id)}>
          <LayoutMap layout={layout} trains={trains} />
          <span className="card-name">{sample.name}</span>
          <span className="card-line">
            {trains.map(({ name, colour }, i) => (
              <span key={i} className="card-train">
                <i className="swatch" style={{ background: colour }} />
                {name}
              </span>
            ))}
            <span className="card-train">轨道 {layout.pieces.length} 块</span>
          </span>
          <span className="card-about">{sample.about}</span>
        </button>
      ))}
    </div>
  );
}
