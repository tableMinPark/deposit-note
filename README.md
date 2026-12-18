# deposit-note (보증금 노트)

전월세 임차인이 보증금을 지키고, 피해를 입었을 때 돌려받을 금액과 할 일을 정리하는 웹 서비스입니다.

- **계약 전**: 매물 위험도 계산, 체크리스트, 시세·건축물대장·집주인 확인
- **피해 대응**: 경매 배당 계산(최우선변제는 근저당 설정일 기준), 시뮬레이션, 대위변제, 할 일, 반환 플랜
- **함께 쓰기**: 구글·카카오 로그인, 건물 사람들과 함께 고치기, 알림, 문서 보관

계정이 없어도 계산과 기록은 모두 이 기기 안에서 동작합니다.

## 실행

```bash
cd frontend
npm install
cp .env.example .env.local   # 필요한 값만 채웁니다
npm run dev                  # http://localhost:3000
npm test                     # 자동 테스트
npm run build                # 배포용 빌드
```

키가 없는 기능은 화면에서 숨겨지거나 "아직 연결되지 않음"으로 표시됩니다. 이 PC에서 로그인을 시험하려면 `frontend/.env.local`에 `TEST_LOGIN=1`을 넣습니다.

## 폴더

| 폴더 | 내용 |
|---|---|
| `frontend/app/` | 화면과 API (Next.js App Router) |
| `frontend/components/` | 공통 컴포넌트와 화면 조각 |
| `frontend/lib/engine/` | 배당·최우선변제 계산 |
| `frontend/lib/server/` | 서버 전용: DB, 로그인, 외부 조회 |
| `frontend/lib/remote/` | 서버와 주고받는 부분: 동기화, 합치기 |
| `frontend/content/` | 가이드와 용어 |
| `frontend/tests/` | 자동 테스트. 숫자는 모두 지어낸 시험 건물 값입니다 |
| `android/` | 안드로이드 앱 프로젝트 (Capacitor) |
| `frontend/mobile/` | 앱이 서버에 못 닿을 때 보여 줄 화면 |

## 개인정보

기획 문서와 실제 사건 자료, 실제 자료로 돌리는 검증 테스트(`frontend/tests/private/`)는 저장소에 올리지 않습니다.

실명·주소·실제 사건번호는 코드와 저장소에 넣지 않습니다. 서버에는 사용자가 직접 올린 사건과 문서만 저장하고, 로그인으로는 구글·카카오의 사용자 번호만 받습니다.
