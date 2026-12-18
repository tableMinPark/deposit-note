import Link from 'next/link';
import { HomeBuilding } from '@/components/home-building';
import { Icon } from '@/components/ui';

export default function Home() {
  return (
    <main className="content page">
      <section className="hero" style={{ paddingTop: 20 }}>
        <div className="in">
          <h1 className="t1 homehd" style={{ fontSize: 32 }}>내 보증금,<br />얼마나 돌려받을까요?</h1>
          <p style={{ margin: '12px 0 22px', color: 'var(--ink2)' }}>회원가입 없이 바로 계산합니다. 입력한 내용은 이 기기에만 저장됩니다.</p>
          <div className="col">
            <Link className="choice dark" href="/recover"><div><p className="t2">보증금을 못 받고 있어요</p><p className="s">배당, LH 매입, 대위변제와 할 일 정리</p></div><Icon n="go" /></Link>
            <Link className="choice" href="/prevent"><div><p className="t2">계약하기 전이에요</p><p className="s">경매로 넘어가도 괜찮은 집인지 확인</p></div><Icon n="go" /></Link>
          </div>
        </div>
        <HomeBuilding />
      </section>
    </main>
  );
}
