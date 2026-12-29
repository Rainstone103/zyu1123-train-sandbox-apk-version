/**
 * What the application does for the page that a page cannot do by itself: it keeps the layouts in a
 * folder, each of them as a file. `bridge.cjs` hands this over. In a browser there is no such thing.
 */
export interface LayoutFolder {
  read(): Promise<Folder>;
  /**
   * Write a layout down under this name, or with a number after it if another one goes by that name.
   * It takes the place of its file from before, if there is an `old` one. Returns the name that it
   * has got, or null if it could not be written.
   */
  write(name: string, text: string, old?: string): string | null;
  /** Returns whether it is gone. */
  remove(name: string): boolean;
  /** Have another folder chosen, and take all of them there. Null if nobody has chosen any. */
  move(): Promise<Moved | null>;
  /** Open the folder in the window that the system has for that. */
  show(): void;
}

/** It is `shut` if it cannot be opened: the disk is not there, or somebody has put it elsewhere. */
export interface Folder {
  path: string;
  shut: boolean;
  files: LayoutOnDisk[];
}

/** The text is null if the file cannot be read. */
export interface LayoutOnDisk {
  name: string;
  text: string | null;
}

/** Where the layouts are now and how many have been taken there, or why they are still where they were. */
export type Moved = { path: string; count: number } | { trouble: string };

declare global {
  var layoutFolder: LayoutFolder | undefined;
}
