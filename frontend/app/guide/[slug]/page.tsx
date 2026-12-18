import type { Metadata } from 'next';
import { AdSlot, Btn, Card, Row } from '@/components/ui';
import { GUIDES } from '@/lib/data/guides';

type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => GUIDES.map((g) => ({ slug: g.slug }));
export async function generateMetadata({ params }: P): Promise<Metadata> { const { slug } = await params, g = GUIDES.find((x) => x.slug === slug)!; return { title: g.title, description: g.desc, openGraph: { title: g.title, description: g.desc, type: 'article' } }; }
export default async function Guide({ params }: P) {
  const { slug } = await params, i = GUIDES.findIndex((x) => x.slug === slug), next = GUIDES[(i + 1) % GUIDES.length], { default: Body } = await import(`@/content/guides/${slug}.mdx`);
  return (
    <main className="content page">
      <div><h1 className="t1">{GUIDES[i].title}</h1><p className="s">{GUIDES[i].desc}</p></div>
      <Card><article className="prose"><Body /></article></Card>
      <p className="legal">2026년 12월에 정리한 일반 안내이며 법률 자문이 아닙니다. 기한과 조건은 법원, 보증기관, LH에서 다시 확인하세요.</p>
      <Card title="이어서 보기"><Row title={next.title} sub={next.desc} href={`/guide/${next.slug}`} /></Card>
      <div className="acts"><Btn v="line" href="/guide">가이드 목록</Btn></div><AdSlot />
    </main>
  );
}
