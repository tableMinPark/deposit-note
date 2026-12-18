/** 키나 주소가 들어 있는 기능만 화면에 연다. 값은 내보내지 않는다 */
export const dynamic = 'force-dynamic';
const has = (...k: string[]) => k.every((x) => !!process.env[x]);
export const GET = () => Response.json({ gov: has('DATA_GO_KR_KEY'), hug: has('HUG_API_URL', 'HUG_API_KEY', 'HUG_FIELDS'), court: has('COURT_API_URL') }, { headers: { 'cache-control': 'no-store' } });
