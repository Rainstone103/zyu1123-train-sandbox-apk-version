import { useState } from 'react';
import { enableNativeOnly, NATIVE_ONLY_DAYS, nativeDaysLeft, nativeOnly } from '../app/nativeMode';

/** Web version: mods are off for seven days, then return by themselves. No marker file is written. */
export function NativeOnlyButton() {
  const [status, setStatus] = useState('');
  const left = nativeDaysLeft();

  if (nativeOnly.on) {
    return (
      <>
        <button className="btn quiet" disabled>
          仅原生（已生效）
        </button>
        <p>{status || `无碰撞、自动吸附、AI沙盘等模组已关闭，约 ${Math.max(1, left)} 天后自动恢复；不写入任何文件。`}</p>
      </>
    );
  }

  const enable = (): void => {
    if (!window.confirm(`仅原生模式会关闭无碰撞、自动吸附、AI沙盘等模组 ${NATIVE_ONLY_DAYS} 天；到期自动恢复，不写入任何文件。继续？`)) return;
    if (!enableNativeOnly()) {
      setStatus('浏览器无法保存到期时间（localStorage 不可用），未启用。');
      return;
    }
    location.reload();
  };

  return (
    <>
      <button className="btn quiet" onClick={enable}>
        仅原生
      </button>
      <p>{status || `关闭无碰撞、自动吸附、AI沙盘等模组 ${NATIVE_ONLY_DAYS} 天；到期自动恢复，不写文件。`}</p>
    </>
  );
}
