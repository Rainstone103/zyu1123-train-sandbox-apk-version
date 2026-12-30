/** Colours and heights of the lamps of a signal, from the top down, and how far its plate reaches. */
const LAMPS: Record<string, { lamps: readonly (readonly [colour: string, y: number])[]; r: number; plate: readonly [y: number, height: number] }> = {
  signal: { lamps: [['green', 5.8], ['yellow', 11.5], ['red', 17.2]], r: 2.4, plate: [1, 21] },
  'signal-home': { lamps: [['yellow', 4.7], ['red', 10.2], ['green', 15.7], ['yellow', 21.2]], r: 2.3, plate: [0, 26] },
};

/** A signal from the front. */
export function SignalIcon({ kind }: { kind: string }) {
  const { lamps, r, plate: [y, height] } = LAMPS[kind];
  const wide = 2 * r + 4.7;
  return (
    <svg className="signal-icon" width="60" height="34" viewBox="0 0 60 34" aria-hidden>
      <path className="i-line" d={`M30 33V${y + height - 2}M26.5 33h7`} />
      <rect className="i-plate" x={30 - wide / 2} y={y} width={wide} height={height} rx={wide / 2} />
      {lamps.map(([colour, at]) => (
        <circle key={at} className={`i-${colour}`} cx="30" cy={at} r={r} />
      ))}
    </svg>
  );
}
