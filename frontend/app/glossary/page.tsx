import type { Metadata } from 'next';
import { GlossarySearch } from '@/components/glossary-search';
import { AdSlot, Card } from '@/components/ui';
export const metadata: Metadata = { title: '경매·전세 용어 사전', description: '말소기준권리, 대항력, 우선변제권, 최우선변제, 배당요구종기처럼 어려운 말을 쉽게 풀었습니다.' };
export default function Glossary() { return <main className="content page"><h1 className="t1">용어 사전</h1><Card><GlossarySearch /></Card><AdSlot /></main>; }
