import { useState } from 'react';
import { enableNativeOnly } from '../app/nativeMode';

/** A one-way switch: delete test/don't load mod.lst under Android/data to come back. */
export function NativeOnlyButton() {
  const [status, setStatus] = useState('');

  const enable = (): void => {
    if (!window.confirm('禁用标题页面等于仅原生模式：会关闭标题页和其他所有 mod，驾驶舱转头保持打开；并写入一个空标记文件；之后只能手动删除该文件才能恢复。继续？')) return;
    if (!enableNativeOnly()) {
      setStatus('写入标记失败：只有 Android 版可用');
      return;
    }
    location.reload();
  };

  return (
    <>
      <button className="btn quiet" onClick={enable}>
        禁用标题页面
      </button>
      <p>
        {status || '禁用标题页面 = 仅原生：关闭标题页和其他所有 mod，驾驶舱转头保持打开；会写入一个 0 字节标记文件，删除该文件才能恢复。路径见 README。'}
      </p>
    </>
  );
}
