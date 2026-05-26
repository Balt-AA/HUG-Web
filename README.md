# Web-HUG

AI 기반 임시주거시설 운영 도상훈련 웹 프로그램.

## 실행

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:3000`을 열면 됩니다.

## 주요 기능

- 통합 카드덱 기반 HUG 훈련
- 이재민 현황 작성
- 지도 기반 공간배치
- 불편 접수·처리 대장
- 룰 기반 운영 검증
- AI 코치 또는 mock 피드백
- 자동 AAR 보고서
- WBLT 평가 설문 CSV export

## 데이터 수정

seed data는 다음 파일에 있습니다.

```txt
public/seed/events.json
public/seed/households.json
public/seed/evacueeCards.json
public/seed/mapSpaces.json
```

현재 기본 seed는 첨부 PDF에서 판독한 카드 기준으로 구성되어 있습니다. 세대카드는 69가구, 이재민 카드 204행이며 이벤트카드 45행을 합쳐 통합덱 `deckNo` 1~249가 중복 없이 이어집니다.

관리자 화면에서 JSON/CSV import/export를 할 수 있습니다. 브라우저 보안상 관리자 화면의 편집 내용은 파일에 직접 저장되지 않으므로, export한 JSON을 seed 파일에 반영해 운용합니다.

## 훈련 진행

1. 홈에서 `새 훈련 시작`을 선택합니다.
2. 팀명, 역할, 훈련 모드, 수용면적 기준, 카드 공개 방식을 입력합니다.
3. `다음 카드 공개`로 이재민 카드와 이벤트 카드를 공개합니다.
4. 이재민 카드는 `이재민 현황에 등록`한 뒤, 카드 또는 세대 행을 지도 공간으로 드래그해 배치합니다.
5. 이벤트 카드가 공개되면 불편 접수·처리 대장에 행이 자동 생성됩니다.
6. 지도 공간을 클릭해 임시화장실, 배식장소, 물자보관소, 흡연구역, 게시판, 휴게실 등 운영 자원을 배치합니다.
7. 운영 검증 탭에서 수용면적, 금지구역, 취약자, 감염 의심자, 반려동물, 이벤트 처리 경고를 확인합니다.
8. `훈련 종료`를 누르면 AAR 화면에서 점수, 위반사항, 미처리 이벤트, 잘한 점, 개선점, 권고사항을 확인하고 export합니다.

## AI 설정

`OPENAI_API_KEY`가 없거나 `AI_PROVIDER=mock`이면 mock 피드백으로 작동합니다.

```env
OPENAI_API_KEY=
AI_PROVIDER=mock
```

키를 넣고 `AI_PROVIDER`를 mock이 아닌 값으로 설정하면 `/api/coach`가 OpenAI Responses API를 호출하고, 실패하면 mock 피드백으로 되돌아갑니다.

## 공개 데모 배포

권장 배포처는 Vercel입니다. 이 저장소에는 Vercel 공개 데모용 설정이 포함되어 있습니다.

```txt
vercel.json
.env.example
.vercelignore
```

Vercel 프로젝트 설정:

```txt
Framework Preset: Next.js
Install Command: npm install
Build Command: npm run build
Environment Variables:
  AI_PROVIDER=mock
```

`OPENAI_API_KEY`는 공개 데모에서는 비워둡니다. 훈련 데이터와 세션 상태는 외부 DB 없이 seed JSON과 브라우저 `localStorage`를 사용합니다.

배포 전 로컬 확인:

```bash
npm run check:deploy
```

GitHub 저장소를 Vercel의 `Add New Project`에서 연결하면 기본 URL이 생성됩니다. 배포 후에는 홈 화면, 새 훈련 시작, 카드 공개, 이재민 등록, 불편 대장 자동 생성, 운영 검증, AAR export를 순서대로 확인합니다.

## 검증

```bash
npm test
npm run build
```
