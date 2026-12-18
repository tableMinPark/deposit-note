'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { STAGES } from '@/lib/data/checklists';
import { saveListing, useStore } from '@/lib/store';
import { Btn, Card, Check, Select, toast } from './ui';

/** 집을 고르면 그 집에 따로 저장되고, 고르지 않으면 공통으로 저장된다 (A-04) */
export function Checklist({ slug }: { slug: string }) {
  const q = useSearchParams().get('home') ?? '', go = useRouter(), { listings, checks } = useStore(), home = listings.find((l) => l.id === q), tail = home ? `?home=${home.id}` : '';
  const stage = STAGES.find((s) => s.slug === slug)!, on = home ? home.checks : checks, done = stage.items.filter((i) => on[i.id]).length;
  const set = (id: string, v: boolean) => (home ? saveListing({ ...home, checks: { ...home.checks, [id]: v } }) : useStore.setState((s) => ({ checks: { ...s.checks, [id]: v } })));
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); toast('특약 문구를 복사했습니다'); } catch { toast('복사하지 못했습니다. 글자를 길게 눌러 복사하세요'); } };
  return (
    <>
      <nav className="pills" aria-label="단계">{STAGES.map((s) => <Link key={s.slug} href={`/prevent/checklist/${s.slug}${tail}`} scroll={false} aria-current={s.slug === slug ? 'page' : undefined}>{s.name}</Link>)}</nav>
      {listings.length > 0 && <Select label="어느 집인가요?" value={home?.id ?? ''} options={[['', '집을 정하지 않음'], ...listings.map((l) => [l.id, l.title || '이름 없는 집'] as const)]} onChange={(v) => go.replace(`/prevent/checklist/${slug}${v ? `?home=${v}` : ''}`, { scroll: false })} />}
      <Card title={`${stage.name}: ${stage.items.length}개 중 ${done}개 확인`}>{stage.items.map((i) => <div key={i.id}><Check strike title={i.t} sub={i.s} on={!!on[i.id]} onChange={(v) => set(i.id, v)} />
        {i.copy && <div style={{ margin: '0 0 12px 39px' }}><p className="s" style={{ background: 'var(--bg)', borderRadius: 12, padding: 14 }}>{i.copy}</p><div style={{ marginLeft: -8 }}><Btn v="text" size="sm" onClick={() => copy(i.copy!)}>문구 복사</Btn></div></div>}
        {i.link && <div style={{ margin: '-8px 0 8px 31px' }}><Btn v="text" size="sm" href={i.link[1]}>{i.link[0]}</Btn></div>}</div>)}</Card>
      {slug === 'signing' && <p className="legal">특약 문구는 참고용 예시입니다. 계약 내용에 맞게 공인중개사나 변호사와 확인하고 쓰세요.</p>}
      {home && <div className="acts"><Btn v="line" href={`/prevent/report/${home.id}`}>이 집 리포트 보기</Btn></div>}
    </>
  );
}
