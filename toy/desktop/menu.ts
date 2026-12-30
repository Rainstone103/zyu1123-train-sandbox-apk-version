import { Menu, app } from 'electron';

/**
 * The menu bar of a Mac; on Windows there is none. Without the part for editing nothing could be
 * copied into the name of a layout. It has no "undo", although the page has: a menu would take ⌘Z
 * for itself, and the page would never hear of it.
 */
export function macMenu(): Menu {
  return Menu.buildFromTemplate([
    {
      label: app.name,
      submenu: [
        { role: 'about', label: `关于${app.name}` },
        { type: 'separator' },
        { role: 'hide', label: `隐藏${app.name}` },
        { role: 'hideOthers', label: '隐藏其他' },
        { role: 'unhide', label: '全部显示' },
        { type: 'separator' },
        { role: 'quit', label: `退出${app.name}` },
      ],
    },
    {
      label: '编辑',
      submenu: [
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '拷贝' },
        { role: 'paste', label: '粘贴' },
        { role: 'selectAll', label: '全选' },
      ],
    },
    {
      label: '窗口',
      role: 'window',
      submenu: [
        { role: 'minimize', label: '最小化' },
        { role: 'zoom', label: '缩放' },
        { role: 'togglefullscreen', label: '全屏' },
        { type: 'separator' },
        { role: 'close', label: '关闭窗口' },
      ],
    },
  ]);
}
