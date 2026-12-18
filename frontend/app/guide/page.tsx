import type { Metadata } from 'next';
import { GlossarySearch } from '@/components/glossary-search';
import { AdSlot, Card, Row } from '@/components/ui';
import { GUIDES } from '@/lib/data/guides';
export const metadata: Metadata = { title: '전세 보증금 가이드', description: '보증금을 못 받았을 때 할 일, 배당요구, 임차권등기, LH 매입, 대위변제, 배당이의를 쉬운 말로 정리했습니다.' };
export default function Guides() {
  return <main className="content page"><h1 className="t1">가이드</h1><div className="wide col"><Card title="상황별 안내">{GUIDES.map((g) => <Row key={g.slug} title={g.title} sub={g.desc} href={`/guide/${g.slug}`} />)}<Row title="계약 단계별 체크리스트" sub="집 구하기 전부터 만기까지" href="/prevent/checklist/before" /></Card><Card title="용어 찾기"><GlossarySearch limit={5} /></Card></div><AdSlot /></main>;
}
