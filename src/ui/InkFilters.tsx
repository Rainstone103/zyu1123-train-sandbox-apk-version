/** SVG filters that the stylesheet draws with. They have to be somewhere in the page to be found by name. */
export function InkFilters() {
  return (
    <svg className="ink-filters" aria-hidden>
      {/* an ink outline round a shape, one whole pixel wide */}
      <filter id="inked" x="-12%" y="-20%" width="124%" height="140%">
        <feMorphology in="SourceGraphic" operator="dilate" radius="1" result="fat" />
        <feFlood floodColor="#30271e" />
        <feComposite in2="fat" operator="in" result="outline" />
        <feMerge>
          <feMergeNode in="outline" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </svg>
  );
}
