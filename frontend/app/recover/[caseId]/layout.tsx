'use client';
import Link from 'next/link';
import { useParams, usePathname, useSearchParams } from 'next/navigation';
import { type ReactNode } from 'react';
import { CaseProvider } from '@/components/case';
import { GoneNotice } from '@/components/case-link';
import { Badge, Btn, Card, Empty, Loading } from '@/components/ui';
import { useStatus, useStore } from '@/lib/store';

const TABS = [['', '개요'], ['/input', '조건·임차인'], ['/distribution', '배당 결과'], ['/simulate', '시뮬레이션'], ['/subrogation', '대위변제'], ['/todo', '할 일'], ['/plan', '반환 플랜'], ['/team', '함께 고치기'], ['/docs', '문서']];

/** 휴대폰과 태블릿에서는 다섯 묶음으로 줄이고, 묶음 안의 화면은 아랫줄에 둔다 */
const GROUPS: [string, string[]][] = [['개요', ['']], ['조건', ['/input']], ['결과', ['/distribution', '/simulate', '/subrogation']], ['할 일', ['/todo', '/plan']], ['함께', ['/team', '/docs']]];

export default function CaseLayout({ children }: { children: ReactNode }) {
  const { caseId } = useParams<{ caseId: string }>(), path = usePathname(), step = useSearchParams().get('step');
  const ready = useStatus((s) => s.ready), c = useStore((s) => s.cases.find((x) => x.id === caseId));
  const base = `/recover/${caseId}`;
  if (!ready) return <main className="content page"><Loading /></main>;
  if (!c) return <main className="content page"><Card><Empty title="이 기기에 없는 사건입니다" sub="다른 기기에서 만든 사건은 백업 파일이나 공유 링크로 가져올 수 있습니다"><Btn v="pri" href="/recover">사건 목록으로</Btn></Empty></Card></main>;
  if (path.endsWith('/plan') && step !== null) return <CaseProvider c={c}>{children}</CaseProvider>;
  const now = GROUPS.find((g) => g[1].some((p) => path === base + p)), link = (p: string, t: string, on: boolean) => <Link key={p} href={base + p} aria-current={on ? 'page' : undefined}>{t}</Link>;
  return (
    <CaseProvider c={c}>
      <div className="casehd"><h1 className="t1"><span>{c.title || '이름 없는 사건'}</span> <Badge>{c.auction.round}회차</Badge></h1><p className="s">{[c.court, c.courtCaseNo].filter(Boolean).join(' ') || '사건번호를 아직 입력하지 않았습니다'}</p></div>
      <div className="case"><nav className="pills full" aria-label="사건 메뉴">{TABS.map(([p, t]) => link(p, t, path === base + p))}</nav>
        <div className="short"><nav className="pills" aria-label="사건 메뉴">{GROUPS.map((g) => link(g[1][0], g[0], g === now))}</nav>{now && now[1].length > 1 && <nav className="pills sub" aria-label={`${now[0]} 메뉴`}>{now[1].map((p) => link(p, TABS.find((x) => x[0] === p)![1], path === base + p))}</nav>}</div>
        <main className="content"><GoneNotice id={caseId} />{children}</main></div>
    </CaseProvider>
  );
}
