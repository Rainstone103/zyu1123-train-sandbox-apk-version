import { memo, useLayoutEffect, useRef } from 'react';
import { type MapDrawing, boxOf } from './map';
import type { TrainOnPlan } from './plans';

interface Props {
  map: MapDrawing;
  trains?: readonly TrainOnPlan[];
}

/** A plan of a layout from straight above. */
export const LayoutMap = memo(function LayoutMap({ map: { board, paths }, trains = [] }: Props) {
  const [x, y, width, height] = boxOf(board);
  const svg = useRef<SVGSVGElement>(null);
  // A layout can have pieces outside its board. Show all of them by scaling the whole map to fit its card.
  useLayoutEffect(() => {
    const element = svg.current;
    if (!element) return;
    const box = element.getBBox();
    if (!Number.isFinite(box.width) || !Number.isFinite(box.height)) return;
    const pad = Math.max(box.width, box.height) * 0.025 + 2;
    element.setAttribute('viewBox', `${box.x - pad} ${box.y - pad} ${box.width + pad * 2} ${box.height + pad * 2}`);
  }, [paths, trains, board]);
  return (
    <svg ref={svg} className="layout-map" viewBox={`${x} ${y} ${width} ${height}`} aria-hidden>
      <rect className="map-board" {...{ x, y, width, height }} />
      {paths.map(([sort, path], i) => (
        <path key={i} className={`map-${sort}`} d={path} />
      ))}
      {trains.map(({ line, colour }, i) => (
        <path key={i} className="map-train" d={line} style={{ stroke: colour }} />
      ))}
    </svg>
  );
});
