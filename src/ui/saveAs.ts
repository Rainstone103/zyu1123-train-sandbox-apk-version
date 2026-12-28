/** These are not allowed in the name of a file, on one system or another. */
const FORBIDDEN = /[\\/:*?"<>|]+/g;

/** Hand a text to the browser as a file, which asks where to put it. */
export function saveAs(name: string, type: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name.replace(FORBIDDEN, '_');
  link.click();
  // by then it has been read, however long somebody looks for a folder
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
