/** The names of the shelves of one part of the box, of which one is open. */
export function ShelfNames({ about, names, open, onOpen, across }: { about: string; names: readonly string[]; open: string; onOpen(name: string): void; across: number }) {
  return (
    <div className="shelf-names" role="tablist" aria-label={about} style={{ gridTemplateColumns: `repeat(${across}, 1fr)` }}>
      {names.map((name) => (
        <button key={name} role="tab" aria-selected={name === open} onClick={() => onOpen(name)}>
          {name}
        </button>
      ))}
    </div>
  );
}
