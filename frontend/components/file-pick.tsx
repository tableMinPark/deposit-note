'use client';
import { useRef, type ReactNode } from 'react';
import { Btn } from './ui';

/** 파일 고르기 버튼. 브라우저 기본 모양은 숨긴다 */
export function FilePick({ accept, onPick, children, v = '', size = '', busy, block = true }: { accept: string; onPick: (f: File) => void; children: ReactNode; v?: '' | 'pri' | 'line'; size?: '' | 'sm'; busy?: boolean; block?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return <><input ref={ref} type="file" accept={accept} hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPick(f); }} /><Btn v={v} size={size} block={block} busy={busy} onClick={() => ref.current?.click()}>{children}</Btn></>;
}
