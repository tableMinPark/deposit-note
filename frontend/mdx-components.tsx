import type { MDXComponents } from 'mdx/types';
import Link from 'next/link';
import { Term } from '@/components/term';
/** MDX 본문에서 <T k="대항력" />으로 용어 설명을 붙인다 */
export const useMDXComponents = (c: MDXComponents): MDXComponents => ({ ...c, T: Term, a: ({ href = '', children }) => (href.startsWith('http') ? <a href={href} target="_blank" rel="noreferrer">{children}</a> : <Link href={href}>{children}</Link>) });
