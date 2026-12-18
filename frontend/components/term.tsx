'use client';
import { useState } from 'react';
import { GLOSSARY } from '@/lib/data/glossary';
import { Btn, Sheet } from './ui';
export function Term({ k, children }: { k: string; children?: string }) {
  const [open, setOpen] = useState(false), g = GLOSSARY.find((x) => x.term === k);
  if (!g) return <>{children ?? k}</>;
  return <><button type="button" className="term" onClick={() => setOpen(true)} aria-label={`${children ?? k}, 뜻 보기`}>{children ?? k}</button>{open && <Sheet title={g.term} onClose={() => setOpen(false)} acts={<><Btn block onClick={() => setOpen(false)}>닫기</Btn><Btn v="text" block href="/glossary">다른 용어 보기</Btn></>}><p>{g.desc}</p></Sheet>}</>;
}
