import { SPACING, type Bridge, type PieceDef } from '../../core/pieces';
import { pathPoseAt } from '../../core/path';
import { tracePath } from '../trace';

/** The little pictures of the track in the parts box: bridges from the side, which is how one tells them apart, and everything else from above. */

/** Pixels per millimetre. All that is seen from above is drawn to the same scale, so that sizes compare, unless it would be too large for its place. */
const SCALE = 0.23;
const ROOM = { width: 72, height: 42 };
/** Half the width of a roadbed, with a little paper round it. */
const MARGIN = 13;

/** From above: whatever it lies on or in, its bed, and its rails as one line. */
function Plan({ def }: { def: PieceDef }) {
  const { paths, ports, half = 0, cover = 0, frame, bed, kind } = def;
  const spots = paths.flatMap((path) => Array.from({ length: 13 }, (_, i) => pathPoseAt(path, (path.len * i) / 12)));
  const [xs, ys] = [spots.map(({ x }) => x), spots.map(({ y }) => -y)];
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const beside = Math.max(MARGIN, half, cover) + 3;
  const scale = Math.min(SCALE, ROOM.width / (maxX - minX + 2 * MARGIN), ROOM.height / (maxY - minY + 2 * beside));
  // The units of the viewBox are whole pixels, so that the ink outline is as thick as it is elsewhere. A straight
  // piece has no height of its own to be outlined in: the frame that nobody sees has.
  const width = Math.ceil((maxX - minX + 2 * MARGIN) * scale);
  const height = Math.ceil((maxY - minY + 2 * beside) * scale);
  const left = ((minX + maxX) / 2) * scale - width / 2;
  const top = ((minY + maxY) / 2) * scale - height / 2;
  const lines = paths.map((path) => tracePath(path));
  // a deck or a street is as wide as its two halves, and so is a hill
  const under = frame === 'tunnel' ? 'hill' : half ? 'deck' : null;
  const mouths = frame === 'tunnel' && ports.map(({ pose: { x, y, h } }) => {
    const [dx, dy] = [Math.sin(h) * cover * 0.6, Math.cos(h) * cover * 0.6];
    return `M${x - dx} ${-y - dy}L${x + dx} ${-y + dy}`;
  }).join('');
  return (
    <svg className="piece-icon" data-frame={frame} data-bed={bed} width={width} height={height} viewBox={`${left} ${top} ${width} ${height}`} aria-hidden>
      <rect x={left} y={top} width={width} height={height} fill="none" />
      <g transform={`scale(${scale})`}>
        {under && lines.map((d, i) => <path key={i} className={under} d={d} strokeWidth={2 * Math.max(half, cover, kind === 'double' ? SPACING / 2 : 0)} />)}
        {['bed', 'rails'].map((layer) => lines.map((d, i) => <path key={`${layer}${i}`} className={layer} d={d} />))}
        {kind === 'stop' && <path className="buffers" d={`M${maxX} -13V13`} />}
        {mouths && <path className="portal" d={mouths} />}
      </g>
    </svg>
  );
}

/** A bridge from the side: its members as lines, its plates as shapes, and how far it reaches above the line of the track and below it. x runs along it and y down, in millimetres. */
interface Side {
  lines?: string;
  plates?: string;
  ribs?: string;
  above: number;
  below: number;
}

const zigzag = (length: number, panels: number, high: number, low = 0): string =>
  `M0 ${low}${Array.from({ length: panels }, (_, i) => `L${((i + 0.5) * length) / panels} ${high}L${((i + 1) * length) / panels} ${low}`).join('')}`;
const warren = (length: number, panels: number, high: number): Side => ({
  lines: `M0 0H${length}M${length / panels / 2} ${-high}H${length - length / panels / 2}${zigzag(length, panels, -high)}`, above: high, below: 0,
});
const ribs = (length: number, every: number, top: number, bottom: number): string =>
  Array.from({ length: Math.round(length / every) - 1 }, (_, i) => `M${(i + 1) * every} ${top}V${bottom}`).join('');

const SIDES: Record<Bridge, (length: number, def: PieceDef) => Side> = {
  truss: (length, { kind }) => warren(length, kind === 'double' ? 6 : 8, 47),
  pony: (length) => warren(length, 6, 19),
  bowed: (length) => {
    const [count, step] = [12, length / 12];
    const top = (i: number): string => `${i * step} ${-(50 + 30 * (1 - ((i - 6) / 5) ** 2))}`;
    const tops = Array.from({ length: count - 1 }, (_, i) => i + 1);
    const web = tops.map((i) => `M${top(i)}L${i * step} 0${i % 2 ? `M${(i - 1) * step} 0L${top(i)}L${(i + 1) * step} 0` : ''}`);
    return { lines: `M0 0L${tops.map(top).join('L')}L${length} 0Z${web.join('')}`, above: 80, below: 0 };
  },
  through: (length) => ({ plates: `M0 -10H${length}V4H0Z`, ribs: ribs(length, 14, -8, 2), above: 10, below: 4 }),
  girder: (length) => ({ plates: `M0 0H${length}V5H${length - 9}L${length - 18} 11H18L9 5H0Z`, ribs: ribs(length, 10, 1, length > 100 ? 9 : 8), above: 0, below: 11 }),
  trough: (length) => ({ plates: `M0 -4H${length}V3H0Z`, ribs: ribs(length, 11.7, -2, 1.5), above: 4, below: 3 }),
  decktruss: (length) => {
    const step = length / 6;
    const web = Array.from({ length: 7 }, (_, i) => `M${i * step} 0V33${i < 6 ? (i % 2 ? `L${(i + 1) * step} 0` : `M${i * step} 0L${(i + 1) * step} 33`) : ''}`);
    return { lines: `M0 0H${length}M0 33H${length}${web.join('')}`, above: 0, below: 33 };
  },
  arch: (length) => {
    const leg = length > 100 ? 16 : 13;
    const [span, crown] = [length / 2 - leg, length > 100 ? 8 : 11];
    return { plates: `M0 0H${length}V54H${length - leg}V34A${span} ${34 - crown} 0 0 0 ${leg} 34V54H0Z`, above: 0, below: 54 };
  },
};

/** What the top of a rail is above the line that the sides are measured from. */
const RAIL = 6;

function FromTheSide({ def, frame }: { def: PieceDef; frame: Bridge }) {
  const { length = 0, tint } = def;
  const { lines, plates, ribs: struts, above, below } = SIDES[frame](length, def);
  const [up, down] = [Math.max(above, RAIL) + 3, below + 3];
  const scale = Math.min(0.44, (ROOM.width - 4) / length, ROOM.height / (up + down));
  const [width, height] = [Math.ceil(length * scale + 4), Math.ceil((up + down) * scale)];
  const pen = (pixels: number): number => pixels / scale;
  return (
    <svg className="piece-icon side" data-tint={tint ?? 'stone'} width={width} height={height} viewBox={`-2 ${-up * scale} ${width} ${height}`} aria-hidden>
      <g transform={`scale(${scale})`}>
        {plates && <path className="plates" d={plates} strokeWidth={pen(1.1)} />}
        {struts && <path className="struts" d={struts} strokeWidth={pen(1)} />}
        <path className="track" d={`M0 ${-RAIL / 2}H${length}`} strokeWidth={pen(2.2)} />
        {lines && <path className="members" d={lines} strokeWidth={pen(1.5)} />}
      </g>
    </svg>
  );
}

const isBridge = (frame: PieceDef['frame']): frame is Bridge => !!frame && frame in SIDES;

export const PieceIcon = ({ def }: { def: PieceDef }) => (isBridge(def.frame) ? <FromTheSide def={def} frame={def.frame} /> : <Plan def={def} />);
