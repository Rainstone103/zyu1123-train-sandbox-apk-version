/** What the extension that times the graphics card adds to WebGL. */
const TIME_ELAPSED = 0x88bf;
const DISJOINT = 0x8fbb;

/** Pictures that are on their way at the same time, at the most. */
const MOST = 4;

/** Finds out how long the graphics card is busy with something, if it lets itself be timed. */
export class Stopwatch<Note> {
  private readonly able: boolean;
  private readonly idle: WebGLQuery[] = [];
  private readonly running: { query: WebGLQuery; note: Note }[] = [];

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.able = !!gl.getExtension('EXT_disjoint_timer_query_webgl2');
  }

  /** Draw something, with a note that comes back with the time it took. */
  time(note: Note, draw: () => void): void {
    const { gl } = this;
    const query = this.able && this.running.length < MOST ? (this.idle.pop() ?? gl.createQuery()) : null;
    if (query) gl.beginQuery(TIME_ELAPSED, query);
    draw();
    if (!query) return;
    gl.endQuery(TIME_ELAPSED);
    this.running.push({ query, note });
  }

  /** What has come in by now, in milliseconds. The card is a picture or two behind. */
  *read(): Generator<[time: number, note: Note]> {
    const { gl, running, idle } = this;
    while (running.length && gl.getQueryParameter(running[0].query, gl.QUERY_RESULT_AVAILABLE)) {
      const { query, note } = running.shift() as (typeof running)[0];
      const time = (gl.getQueryParameter(query, gl.QUERY_RESULT) as number) / 1e6;
      idle.push(query);
      // now and then the card loses count, as when it changes its speed
      if (!gl.getParameter(DISJOINT) && time > 0) yield [time, note];
    }
  }
}
