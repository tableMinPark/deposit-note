import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Loading } from '@/components/ui';
import { ListingSim } from '@/components/listing-sim';
export const metadata: Metadata = { title: '전세 보증금 회수 시뮬레이션', description: '이 집이 경매로 넘어가면 보증금을 얼마나 돌려받는지 낙찰가율별로 계산합니다.' };
export default function Page() { return <Suspense fallback={<main className="content page"><Loading /></main>}><ListingSim /></Suspense>; }
