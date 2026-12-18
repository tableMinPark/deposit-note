'use client';
import { useState, type ReactNode } from 'react';
import { Badge, Btn, Card, Check, Empty, KV, Money, Notice, NumField, Row } from '@/components/ui';
import { date, won } from '@/lib/format';
import { dealStats } from '@/lib/remote/deals';
import type { DiffLine } from '@/lib/remote/court';
import type { CourtData, Deal, Defaulter, Ledger } from '@/lib/remote/types';

export const Source = ({ name, at }: { name: string; at: string }) => <p className="s">{name}, {new Date(at).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })} 조회</p>;

/** 거래 목록과 중앙값 (A-08) */
export function DealsView({ deals, at, rent, failedMonths = 0, onUse }: { deals: Deal[]; at: string; rent: boolean; failedMonths?: number; onUse: (v: number) => void }) {
  const [area, setArea] = useState(0), [all, setAll] = useState(false), s = dealStats(deals, area || undefined);
  return (
    <div className="col">
      {failedMonths > 0 && <Notice tone="bad">{failedMonths}개월 치를 불러오지 못해 빠져 있습니다.</Notice>}
      <NumField label="비슷한 면적만 보기" unit="㎡" value={area} hint="넣으면 면적이 20% 안에서 비슷한 거래만 셉니다" onChange={setArea} />
      {!s.n ? <Empty title="조건에 맞는 거래가 없습니다" sub="기간을 늘리거나 면적을 지워 보세요" /> : <>
        <div><p className="s">{rent ? '전세 보증금' : '매매가'} 중앙값</p><Money v={s.mid} size="lg" /></div>
        <KV rows={[['거래', `${s.n}건`], ['가장 낮은 값', won(s.lo)], ['가장 높은 값', won(s.hi)]]} />
        {s.few && <Notice tone="bad">거래가 적어 시세로 쓰기 어렵습니다. 다른 자료와 함께 보세요.</Notice>}
        {!rent && <Btn v="pri" block onClick={() => onUse(s.mid)}>중앙값을 예상 시세로 넣기</Btn>}
        <div>{s.list.slice(0, all ? 100 : 4).map((d, i) => <Row key={i} title={won(d.price)} sub={[d.dong, d.name, `${d.area}㎡`, d.floor && `${d.floor}층`].filter(Boolean).join(', ')} end={<span className="s">{date(d.date)}</span>} />)}</div>
        {s.n > 4 && <Btn size="sm" onClick={() => setAll(!all)}>{all ? '접기' : `${Math.min(s.n, 100) - 4}건 더 보기`}</Btn>}
      </>}
      <Source name="국토교통부 실거래가" at={at} />
    </div>
  );
}

const HOME = /주택|다가구|다세대|연립|아파트|오피스텔/;
/** 건축물대장 표제부 (A-09) */
export function LedgerView({ x, at, onUse }: { x: Ledger; at: string; onUse?: () => void }) {
  const home = HOME.test(`${x.use} ${x.detail ?? ''}`);
  return (
    <div className="col">
      <div><p className="t3">{x.address}</p>{x.name && <p className="s">{x.name}</p>}</div>
      <KV rows={[['용도', <>{x.use} {!home && <Badge tone="bad">확인 필요</Badge>}</>, x.detail], ['가구 수', x.families ? `${x.families}가구` : '적혀 있지 않음'], ['세대 수', x.units ? `${x.units}세대` : '적혀 있지 않음'], ['층수', `지상 ${x.floors}층${x.basement ? `, 지하 ${x.basement}층` : ''}`], ['사용승인일', date(x.approvedAt)], ['연면적', `${x.area.toLocaleString('ko-KR')}㎡`]]} />
      {!home && <Notice tone="bad">주택으로 적혀 있지 않습니다. 전입신고와 보증보험이 되는지 먼저 확인하세요.</Notice>}
      {x.families > 1 && <Notice>{x.families}가구가 사는 집입니다. 먼저 들어온 임차인이 몇 세대인지, 보증금이 얼마인지 확인하세요.</Notice>}
      {onUse && <Btn v="pri" block onClick={onUse}>이 건물로 적어 두기</Btn>}
      <Row title="위반건축물 확인" sub="이 자료에는 나오지 않습니다. 정부24에서 대장을 떼어 보세요" href="https://www.gov.kr" />
      <Source name="국토교통부 건축HUB" at={at} />
    </div>
  );
}

/** 이름이 같은 공개 기록 (A-10). 같은 사람이라고 단정하지 않는다 */
export function LandlordView({ name, list, at }: { name: string; list: Defaulter[]; at: string }) {
  return (
    <Card title={list.length ? `이름이 같은 공개 기록 ${list.length}건` : '이름이 같은 공개 기록이 없습니다'}>
      <div className="col">
        {list.length ? <Notice tone="bad">이름이 같아도 다른 사람일 수 있습니다. 등기부와 계약서의 주소, 나이를 비교해 보세요.</Notice> : <Notice>공개 명단에 없다는 뜻일 뿐입니다. 빚이나 세금이 없다는 확인은 아닙니다.</Notice>}
        <div>{list.map((d, i) => <Row key={i} title={<>{name} {d.age && <Badge>{d.age}</Badge>}</>} sub={[d.address, d.baseDate && `${date(d.baseDate)} 기준`].filter(Boolean).join(', ')} end={d.debt ? <span className="s">공개된 채무<br /><b>{won(d.debt)}</b></span> : undefined} />)}</div>
        <Source name="주택도시보증공사 상습 채무불이행자 공개" at={at} />
      </div>
    </Card>
  );
}

/** 법원에서 읽은 값을 골라서 넣기 (B-15) */
export function CourtView({ pasted, d, lines, picked, onPick, children }: { pasted?: boolean; d: CourtData; lines: DiffLine[]; picked: string[]; onPick: (keys: string[]) => void; children?: ReactNode }) {
  return (
    <div className="col">
      {lines.length ? <><p className="s">넣을 항목을 고르세요. 고르지 않은 값은 그대로 둡니다.</p>
        <div>{lines.map((l) => <Check key={l.key} title={`${l.label}: ${l.next}`} sub={`지금 값: ${l.now}`} on={picked.includes(l.key)} onChange={(v) => onPick(v ? [...picked, l.key] : picked.filter((k) => k !== l.key))} />)}</div></> : <Empty title="지금 입력한 값과 같습니다" sub="바꿀 것이 없습니다" />}
      {d.parties.length > 0 && <KV rows={d.parties.map((p) => [p.kind, `${p.count}명`])} />}
      <p className="s">이해관계인 이름은 가져오지 않습니다. 청구금액은 근저당 금액과 달라 넣지 않습니다.</p>
      {pasted ? <p className="s">붙여 넣은 글에서 읽은 값입니다. 법원 화면과 같은지 확인하세요.</p> : <Source name="법원경매정보" at={d.at} />}
      {children}
    </div>
  );
}
