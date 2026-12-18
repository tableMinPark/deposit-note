import { notFound } from 'next/navigation';
import { Draft } from './view';
export const metadata = { title: '시안', robots: { index: false } };
/** 남은 페이즈 시안. 개발할 때만 열린다 */
export default function Page() { if (process.env.NODE_ENV === 'production') notFound(); return <Draft />; }
