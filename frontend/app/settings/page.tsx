'use client';
import { FilePick } from '@/components/file-pick';
import { useSync } from '@/lib/remote/sync';
import { Btn, Card, confirmThen, Notice, Row, toast } from '@/components/ui';
import { date, today } from '@/lib/format';
import { dataSchema } from '@/lib/schema';
import { emptyData, useStatus, useStore } from '@/lib/store';

const APP = 'deposit-note';
export default function Settings() {
  const s = useStore(), ready = useStatus((x) => x.ready), count = `사건 ${s.cases.length}개, 후보 집 ${s.listings.length}개`;
  const save = () => {
    const { cases, listings, checks } = useStore.getState(), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: APP, version: 1, exportedAt: new Date().toISOString(), data: { cases, listings, checks } }, null, 1)], { type: 'application/json' }));
    a.download = `보증금노트_백업_${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    useStore.setState({ lastBackupAt: today() }); toast('백업 파일을 내려받았습니다');
  };
  const load = async (f: File) => {
    try {
      const j = JSON.parse(await f.text());
      if (j.app !== APP) throw new Error();
      const d = dataSchema.parse(j.data);
      confirmThen({ title: '이 백업으로 되돌릴까요?', body: `지금 있는 ${count}가 백업의 사건 ${d.cases.length}개, 후보 집 ${d.listings.length}개로 바뀝니다.${Object.keys(useSync.getState().links).length ? ' 함께 고치는 사건은 백업의 내용이 다른 사람에게도 반영됩니다.' : ''}`, ok: '되돌리기', bad: true, run: () => { useStore.setState({ ...emptyData(), ...d }); useStatus.setState({ broken: false }); toast('백업 내용으로 되돌렸습니다'); } });
    } catch { toast('보증금 노트의 백업 파일이 아니거나 내용이 깨졌습니다'); }
  };
  return (
    <main className="content page">
      <h1 className="t1">설정</h1>
      <Notice>입력한 내용은 이 브라우저에만 있습니다. 방문 기록을 지우면 함께 지워질 수 있으니 백업해 두세요.</Notice>
      <Card title="내 데이터">
        <Row title="백업 파일 받기" sub={<>{ready ? count : '불러오는 중'}<br />마지막 백업: {s.lastBackupAt ? date(s.lastBackupAt) : '없음'}</>} end={<Btn v="pri" size="sm" disabled={!ready} onClick={save}>받기</Btn>} />
        <Row title="백업에서 되돌리기" sub="덮어쓰기 전에 한 번 더 확인합니다" end={<FilePick accept=".json,application/json" size="sm" block={false} onPick={load}>파일 고르기</FilePick>} />
        <Row title="모두 지우기" sub="되돌릴 수 없습니다" end={<Btn v="bad" size="sm" disabled={!ready} onClick={() => confirmThen({ title: '모두 지울까요?', body: `${count}와 체크한 항목이 이 기기에서 사라지며 되돌릴 수 없습니다.`, ok: '모두 지우기', bad: true, run: () => { useStore.setState(emptyData()); try { localStorage.removeItem(`${APP}-broken`); } catch { /* 저장소가 막힘 */ } toast('모두 지웠습니다'); } })}>지우기</Btn>} />
      </Card>
      <Card title="계정"><Row title="로그인하고 함께 쓰기" sub="함께 고치기, 알림, 문서 보관에만 필요합니다" href="/account" /></Card>
      <Card title="개인정보"><p>계정 없이 쓰면 입력한 내용을 서버에 저장하지 않습니다. 로그인한 뒤 직접 올린 사건과 문서만 서버에 저장됩니다. 가져온 엑셀과 등기부는 이 기기 안에서만 읽습니다. 공유 링크는 직접 만들어 보낼 때만 다른 사람에게 전달됩니다.</p></Card>
    </main>
  );
}
