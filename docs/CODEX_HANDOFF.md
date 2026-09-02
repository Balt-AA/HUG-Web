# Web-HUG Codex 인수인계

업데이트 기준일: 2026-09-02

## 현재 기준선

- GitHub: `https://github.com/Balt-AA/HUG-Web.git`
- 작업 브랜치: `codex/webhug`
- 대상 OS: macOS와 Windows 11
- 런타임: Node.js 24~26, Next.js 15 App Router, TypeScript
- 로컬 서버: Next.js + Socket.IO 커스텀 서버 `server.ts`
- 로컬 저장: SQLite `data/web-hug.db`, 업로드 `data/uploads/`
- 인증: HttpOnly 쿠키, 교육생·강사·관리자 역할
- 외부 AI 기본값: `AI_PROVIDER=mock`

Windows 컴퓨터에서 시작할 때 PowerShell로 `npm run setup:local`을 실행한다. LAN 서버로 쓸 경우 `npm run setup:lan`을 사용한다. Mac의 기존 계정과 세션 이전은 `docs/LOCAL_TRANSFER.md`를 따른다. Windows에서도 `npm start`가 작동하도록 `cross-env`를 사용한다.

## 최근 구현된 동작

- 세대 구성원을 연속으로 유지하는 세대 묶음 무작위 카드덱
- 강사의 카드번호 지정 공개와 중복·미존재 안내
- 현재 카드 대상자 `주인공` 강조
- 이재민 현황과 불편접수대장의 로컬 초안, `행 저장`, 동시 편집 충돌 처리
- 모든 지도에서 같은 세대 카드 전체 공개 후 나타나는 배치 대기 목록
- 체육관 1~50명 수용구역, `인원 × 2.6㎡`, `zoneId` 기반 세대 연동 이동
- 체육관 출입구 A/B, 통로·고정시설 중첩 검증
- 운동장의 정확한 좌표 자원 배치·재이동, 정문 전면 공간, 소동물 보호구역
- 이벤트별 권장 자원과 위치 후보, 대장 위치·관련 자원 자동 연결
- 기존 세션의 저장된 덱 순서와 지도 데이터 하위 호환

## 주요 파일

- 세션 화면과 실시간 명령: `src/app/training/page.tsx`, `src/domain/sessionCommands.ts`
- 덱: `src/domain/deck.ts`
- 대장: `src/components/ledger/`
- 지도: `src/components/map/`
- 규칙과 점수: `src/domain/ruleEngine.ts`, `src/domain/scoring.ts`
- 계정·DB·실시간 서버: `src/server/`
- seed: `public/seed/`
- 로컬 전송: `scripts/export-local-transfer.ts`, `scripts/import-local-transfer.ts`

## 변경 시 지켜야 할 호환성

- 기존 진행·종료 세션의 `session.deck` 순서를 재무작위화하지 않는다.
- 기존 세션 JSON과 명령 타입은 하위 호환으로 읽어야 한다.
- 훈련 데이터와 계정은 브라우저가 아니라 서버 DB가 기준이다.
- 대장 입력 중 한글 조합마다 서버 명령을 보내지 않는다. 한 행 저장당 명령과 결정 로그는 한 번이어야 한다.
- 룰 엔진 점수와 핵심 경고는 LLM에 의존하지 않는다.
- `data/`, `.env.local`, 실제 토큰과 전송 파일을 커밋하지 않는다.

## 완료 전 검증

```bash
npm test
npx tsc --noEmit
npm run build
git diff --check
```

대장·실시간 기능을 수정한 경우 서로 다른 브라우저 두 개로 같은 세션에 접속해 한글 저장, 명령 1회 반영, 충돌 복구를 추가로 확인한다.
