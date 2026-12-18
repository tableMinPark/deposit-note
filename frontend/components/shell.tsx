'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { loadStore, useStatus, watchOtherTabs } from '@/lib/store';
import { startAuto } from '@/lib/remote/auto';
import { settleClash, startSync, useSync } from '@/lib/remote/sync';
import { ClashSheet } from './views/team';
import { Btn, Icon, Mark, Notice, Overlays, type IconName } from './ui';

const NAV: [string, string, IconName, string[]][] = [
  ['/', '홈', 'home', []], ['/prevent', '계약 전', 'search', ['/prevent']], ['/recover', '피해 대응', 'shield', ['/recover']],
  ['/guide', '가이드', 'book', ['/guide', '/glossary']], ['/settings', '설정', 'set', ['/settings', '/account', '/notices']],
];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname(), { saveError, broken } = useStatus();
  const clash = useSync((s) => s.clash), me = useSync((s) => s.me), unread = useSync((s) => s.unread);
  useEffect(() => { let off = () => {}, gone = false; void loadStore().then(() => { if (!gone) { const a = startSync(), b = startAuto(); off = () => { a(); b(); }; } }); const w = watchOtherTabs(); return () => { gone = true; off(); w(); }; }, []);
  const on = (x: (typeof NAV)[number]) => (path === x[0] || x[3].some((p) => path.startsWith(p)) ? 'page' : undefined);
  return (
    <div className="app">
      <header className="top"><Link className="logo" href="/"><Mark />보증금 노트</Link><nav aria-label="주 메뉴">{NAV.slice(1).map((x) => <Link key={x[0]} href={x[0]} aria-current={on(x)}>{x[1]}</Link>)}</nav>{me && <Link className="bell" href="/notices" aria-label={unread ? `알림, 안 읽은 알림 ${unread}개` : '알림'}><Icon n="bell" />{unread > 0 && <i />}</Link>}</header>
      {(saveError || broken) && <div className="content page no-print" style={{ flex: 'none', paddingBottom: 0 }}>
        {saveError && <Notice tone="bad" act={<Btn size="sm" href="/settings">백업</Btn>}>이 브라우저에 저장할 수 없습니다. 창을 닫으면 입력한 내용이 사라지니 백업 파일을 받아 두세요.</Notice>}
        {broken && <Notice tone="bad">저장된 내용을 읽지 못해 빈 상태로 열었습니다. 백업 파일이 있으면 설정에서 되돌릴 수 있습니다.</Notice>}
      </div>}
      {children}
      <nav className="tabbar" aria-label="주 메뉴">{NAV.map((x) => <Link key={x[0]} href={x[0]} aria-current={on(x)}><Icon n={x[2]} />{x[1]}</Link>)}</nav>
      {clash && <ClashSheet key={`${clash.id}${clash.rev}`} list={clash.list} onClose={() => settleClash([])} onDone={settleClash} />}
      <Overlays />
    </div>
  );
}
