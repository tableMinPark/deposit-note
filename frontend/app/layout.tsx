import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './globals.css';
import { Shell } from '@/components/shell';

export const metadata: Metadata = {
  title: { default: '보증금 노트', template: '%s | 보증금 노트' },
  description: '전월세 보증금을 얼마나 돌려받을 수 있는지 계산하고, 계약 전 확인부터 경매 대응까지 정리합니다.',
  openGraph: { siteName: '보증금 노트', locale: 'ko_KR', type: 'website' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#f0f4f2' };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="ko"><body><Shell>{children}</Shell></body></html>;
}
