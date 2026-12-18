import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Checklist } from '@/components/checklist';
import { AdSlot, Loading } from '@/components/ui';
import { STAGES } from '@/lib/data/checklists';

type P = { params: Promise<{ stage: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => STAGES.map((s) => ({ stage: s.slug }));
export async function generateMetadata({ params }: P): Promise<Metadata> { const slug = (await params).stage, x = STAGES.find((q) => q.slug === slug)!; return { title: `전월세 체크리스트: ${x.name}`, description: x.items.slice(0, 3).map((i) => i.t).join(', ') }; }
export default async function Page({ params }: P) {
  const { stage } = await params;
  return <main className="content page"><h1 className="t1">체크리스트</h1><Suspense fallback={<Loading />}><Checklist slug={stage} /></Suspense><AdSlot /></main>;
}
