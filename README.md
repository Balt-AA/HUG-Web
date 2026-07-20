# Web-HUG

AI 기반 임시주거시설 운영 도상훈련 웹 프로그램.

## 실행

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:3000`을 열면 됩니다.

## 주요 기능

- 이재민·이벤트 분리 카드덱과 카드 유형별 색상
- 학교 외관·내부 배치를 전환하는 3D 캠퍼스 현황
- 학교 층별·체육관·운동장 인터랙티브 도면
- 체육관 1인당 2.6㎡ 수용면적 기반 배치구역
- 수기 이재민 등록 현황과 수기 불편 접수·처리 대장
- 세대·개인·운영 자원 드래그 앤 드롭 및 재배치
- 아이디/비밀번호 로그인과 교육생·강사·관리자 권한
- 팀 공유 코드 기반 4~5인 실시간 협업
- 관리자 계정 생성·수정·비활성화·삭제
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

현재 기본 seed는 첨부 PDF에서 판독한 카드 중 사례번호 124번까지를 사용합니다. 25가구 104명(이재민 74명, 일시대피 여행객 30명)과 이벤트카드 45개로 구성되어 있습니다. 이재민 카드는 완파·반파·부분파손·일시대피자, 이벤트 카드는 배치 필요·처리 기록 유형이 구조화되어 있습니다.

관리자 화면에서 JSON/CSV import/export를 할 수 있습니다. 브라우저 보안상 관리자 화면의 편집 내용은 파일에 직접 저장되지 않으므로, export한 JSON을 seed 파일에 반영해 운용합니다.

## 훈련 진행

1. 계정으로 로그인합니다. 강사 또는 관리자가 팀 공유 코드를 포함한 훈련을 생성합니다.
2. 교육생은 전달받은 공유 코드로 입장합니다. 계정의 세부 역할에 맞는 메뉴만 표시됩니다.
3. 강사·관리자가 `다음 카드 공개`로 이재민 카드와 이벤트 카드를 공개합니다.
4. 이재민 카드에서 수기 등록행을 시작하고 등록 현황의 항목을 직접 작성합니다. 같은 세대 카드가 모두 공개되면 세대 행을 도면으로 드래그해 배치할 수 있습니다.
5. 이벤트 카드에서 수기 접수행을 시작하고 접수 내용, 담당, 처리결과와 상태를 직접 작성합니다.
6. 전체도면, 학교층별 도면, 체육관 도면, 운동장 도면, 이재민 등록현황, 불편접수처리대장 탭을 오가며 훈련합니다.
7. 자원 목록의 운영 자원을 도면으로 드래그해 배치하고, 설치된 자원을 다시 드래그해 재배치합니다.
8. 체육관에서는 통로를 직접 지정하고, 배치구역은 수용인원을 선택해 `인원 × 2.6㎡` 크기로 생성합니다.
9. 운영 검증 탭에서 수용면적, 금지구역, 취약자, 감염 의심자, 반려동물, 이벤트 처리 경고와 50+50점 평가표를 확인합니다.
10. `훈련 종료`를 누르면 AAR 화면에서 점수, 위반사항, 미처리 이벤트, 잘한 점, 개선점, 권고사항을 확인하고 export합니다.

## 로컬 데모 계정

Supabase 환경변수가 없으면 같은 브라우저의 여러 탭에서 로그인과 실시간 동기화를 시험할 수 있습니다.

| 권한 | 아이디 | 비밀번호 |
| --- | --- | --- |
| 관리자 | `admin` | `admin1234` |
| 강사 | `instructor` | `instructor1234` |
| 교육생 | `trainee1` ~ `trainee4` | `trainee1234` |

로컬 계정 비밀번호는 브라우저에 SHA-256 해시로 저장됩니다. 이 모드는 개발 확인용이며, 외부 배포의 다중 기기 협업에는 Supabase를 사용합니다.

## Supabase 실시간 협업 설정

1. Supabase 프로젝트를 생성합니다.
2. SQL Editor에서 [`supabase/schema.sql`](supabase/schema.sql)을 실행합니다.
3. Authentication에서 첫 관리자 사용자를 `admin@webhug.local` 이메일로 생성하고 이메일을 확인 처리합니다.
4. 생성된 사용자 UUID로 관리자 프로필을 등록합니다.

```sql
insert into public.profiles (id, username, display_name, role)
values ('AUTH_USER_UUID', 'admin', '시스템 관리자', 'admin');
```

5. `.env.local` 또는 Vercel 환경변수를 설정합니다.

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
```

`SUPABASE_SERVICE_ROLE_KEY`는 브라우저에 전달되지 않으며 `/api/accounts`의 관리자 계정 작업에서만 사용됩니다. 설정 후 관리자는 `/admin/accounts`에서 나머지 교육생·강사 계정을 생성할 수 있습니다.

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
  NEXT_PUBLIC_SUPABASE_URL=...
  NEXT_PUBLIC_SUPABASE_ANON_KEY=...
  SUPABASE_SERVICE_ROLE_KEY=...
```

`OPENAI_API_KEY`는 공개 데모에서는 비워둘 수 있습니다. 카드·지도 seed는 정적 JSON을 사용하며 계정, 공유 훈련 상태, 접속자 상태는 Supabase Auth·Database·Realtime을 사용합니다.

배포 전 로컬 확인:

```bash
npm run check:deploy
```

GitHub 저장소를 Vercel의 `Add New Project`에서 연결하면 기본 URL이 생성됩니다. 배포 후에는 관리자·강사·교육생 계정으로 각각 로그인하고, 같은 공유 코드에 입장해 카드 공개와 대장·지도 변경이 실시간으로 반영되는지 확인합니다.

## 검증

```bash
npm test
npm run build
```
