import type { Metadata } from 'next';
import type { ReactNode } from 'react';
export const metadata: Metadata = { title: '공유받은 플랜', description: '사는 집을 누르면 예상 배당 결과가 나옵니다.', robots: { index: false } };
export default function Layout({ children }: { children: ReactNode }) { return children; }
