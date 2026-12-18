import type { CapacitorConfig } from '@capacitor/cli';
/**
 * 안드로이드 앱은 배포한 웹을 그대로 감싼다 (P3-01).
 * 안드로이드 프로젝트는 저장소 맨 위의 android 폴더에 있다.
 * 빌드하기 전에 APP_SERVER_URL에 배포한 https 주소를 넣고 `npx cap sync android`를 실행한다.
 * appId는 스토어에 올린 뒤 바꿀 수 없으므로 이름을 정한 다음 고친다.
 */
const url = process.env.APP_SERVER_URL;
if (url && !url.startsWith('https://')) throw new Error('APP_SERVER_URL은 https 주소여야 합니다');
const config: CapacitorConfig = { appId: 'kr.example.depositnote', appName: '보증금 노트', webDir: 'mobile', ...(url ? { server: { url, errorPath: 'index.html' } } : {}), android: { path: '../android', allowMixedContent: false } };
export default config;
