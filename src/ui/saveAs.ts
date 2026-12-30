import { fileNameOf } from '../core/save';

/** Hand a text to the browser as a file, which asks where to put it. */
export function saveAs(name: string, type: string, text: string): void {
  // The Android shell has no download shelf of its own: it opens the system's "save as" dialog.
  const android = (globalThis as { AndroidBridge?: { saveFile?(name: string, type: string, text: string): boolean } }).AndroidBridge;
  if (android?.saveFile && android.saveFile(fileNameOf(name), type, text)) return;

  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileNameOf(name);
  link.click();
  // by then it has been read, however long somebody looks for a folder
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
