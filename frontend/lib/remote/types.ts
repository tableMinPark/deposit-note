/* 서버에서 오는 값의 모양. 화면과 서버가 함께 쓴다 */
export type FailCode = 'nokey' | 'busy' | 'limit' | 'changed' | 'input' | 'auth' | 'denied' | 'conflict' | 'missing' | 'offline';
export const FAIL: Record<FailCode, string> = {
  nokey: '아직 연결되지 않은 기능입니다. 직접 입력해 주세요.', busy: '지금 조회할 수 없습니다. 잠시 뒤 다시 해 주세요.', limit: '조회할 수 있는 횟수를 넘었습니다. 나중에 다시 해 주세요.',
  changed: '기관의 응답 모양이 바뀌어 읽지 못했습니다. 일부만 읽은 값은 넣지 않았습니다.', input: '입력한 값을 확인해 주세요.', auth: '다시 로그인해 주세요. 고친 내용은 이 기기에 남아 있습니다.',
  denied: '이 사건을 고칠 권한이 없습니다.', conflict: '다른 사람이 먼저 고쳤습니다.', missing: '찾을 수 없습니다. 지워졌거나 권한이 없어졌을 수 있습니다.', offline: '인터넷에 연결되지 않았습니다. 고친 내용은 이 기기에 남아 있습니다.',
};
export class Fail extends Error { constructor(public code: FailCode, message?: string, public data?: unknown) { super(message ?? FAIL[code]); } }

export const HOUSE_KINDS = [['SH', '단독·다가구'], ['RH', '연립·다세대'], ['Offi', '오피스텔'], ['Apt', '아파트']] as const;
export type HouseKind = (typeof HOUSE_KINDS)[number][0];
export interface Deal { date: string; dong: string; name?: string; area: number; price: number; monthly?: number; floor?: number; built?: number }
export interface DealResult { deals: Deal[]; at: string; failedMonths: number }
export interface RegionCode { code: string; name: string }
export interface Ledger { id: string; address: string; name?: string; use: string; detail?: string; families: number; units: number; floors: number; basement: number; area: number; approvedAt?: string }
export interface Defaulter { name: string; age?: string; address?: string; debt?: number; baseDate?: string }
export interface CourtEvent { date: string; kind: '매각기일' | '매각결정기일' | '배당요구종기' | '배당기일' | '문건' | '송달' | '기타'; title: string }
export interface CourtData { appraisal?: number; round?: number; minPrice?: number; commencementDate?: string; events: CourtEvent[]; parties: { kind: string; count: number }[]; at: string }

export interface Member { id: string; unit?: string; role: 'owner' | 'edit' | 'view'; me: boolean; online?: boolean }
export interface Change { id: number; rev: number; by: string; at: string; lines: string[]; canRestore: boolean }
export interface Invite { id: string; role: 'edit' | 'view'; expiresAt: string; used: number }
export interface Doc { id: string; name: string; kind: string; size: number; type: string; at: string }
export interface Note { id: number; kind: NoteKind; text: string; at: string; read: boolean; caseId?: string }
export const NOTE_KINDS = [['edit', '다른 사람이 고침', '함께 고치는 사건의 조건, 임차인, 일정'], ['date', '기일이 바뀜', '매각기일, 배당기일 등'], ['soon', '기일 전날', '내일이 기일이면 알립니다'], ['paper', '새 문건', '법원에 새로 들어온 문건']] as const;
export type NoteKind = (typeof NOTE_KINDS)[number][0];
export type NotePrefs = Record<NoteKind, boolean>;
export const DOC_KINDS = ['계약서', '등기부', '법원 서류', '기타'] as const;
