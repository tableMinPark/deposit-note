'use client';
import { useState } from 'react';
import { GLOSSARY } from '@/lib/data/glossary';
import { Btn, Field } from './ui';
export function GlossarySearch({ limit }: { limit?: number }) {
  const [q, setQ] = useState(''), k = q.replace(/\s/g, ''), hit = GLOSSARY.filter((g) => !k || (g.term + g.desc).replace(/\s/g, '').includes(k)).sort((a, b) => +b.term.includes(k) - +a.term.includes(k)), shown = limit && !k ? hit.slice(0, limit) : hit;
  return <><Field label="찾을 말" value={q} placeholder="예: 대항력" onChange={setQ} /><dl className="col" style={{ marginTop: 20 }}>{shown.map((g) => <div key={g.term}><dt className="t3">{g.term}</dt><dd className="s">{g.desc}</dd></div>)}</dl>{!shown.length && <p className="s">찾는 말이 없습니다. 다른 말로 찾아보세요.</p>}{limit && !k && <div style={{ marginTop: 16 }}><Btn size="sm" href="/glossary">용어 {GLOSSARY.length}개 모두 보기</Btn></div>}</>;
}
