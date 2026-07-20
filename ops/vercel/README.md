# Vercel + Turso 무료 배포

이 구성은 Mac을 켜 두지 않고 Web-HUG 공개 피드백 데모를 운영하기 위한 기본 배포 방식입니다.

- 앱과 API: Vercel Hobby
- 계정, 공유 훈련, 기록: Turso Free
- 오리엔테이션 동영상과 PDF: Vercel Blob
- 동기화: 1초 간격 변경 로그 조회
- AI: 외부 전송이 없는 Mock 모드

Vercel Hobby는 개인의 비상업적 용도에 한해 무료입니다. 기관의 정식 운영이나 상업적 서비스로 전환할 때는 유료 플랜 또는 자체 서버를 사용하세요.

## 1. Turso 데이터베이스

[Turso](https://turso.tech/)에 GitHub 계정으로 가입한 뒤 CLI를 설치하고 로그인합니다.

```bash
brew install tursodatabase/tap/turso
turso auth signup
```

새 계정과 빈 훈련 기록으로 시작하는 경우:

```bash
turso db create web-hug
turso db show web-hug --url
turso db tokens create web-hug
```

첫 요청에서 앱이 테이블과 `admin` 계정을 자동 생성합니다. 이때 Vercel에 12자 이상의 `WEBHUG_BOOTSTRAP_ADMIN_PASSWORD`가 설정되어 있어야 합니다.

현재 Mac의 계정과 훈련 기록을 옮기는 경우에는 로컬 서버를 종료한 다음 아래 명령을 사용합니다.

```bash
npm run prepare:turso
turso db create web-hug --from-file tmp/web-hug-turso-import.db
turso db show web-hug --url
turso db tokens create web-hug
rm tmp/web-hug-turso-import.db
```

`tmp/web-hug-turso-import.db`에는 비밀번호 해시와 훈련 기록이 들어 있습니다. 공개 저장소나 메신저에 올리지 마세요. 동영상과 PDF 파일은 DB에 포함되지 않으므로 배포 후 관리자 화면에서 다시 업로드합니다.

## 2. Vercel 프로젝트

[Vercel](https://vercel.com/)에 GitHub 계정으로 가입합니다. GitHub 저장소를 가져오거나 프로젝트 폴더에서 CLI로 연결할 수 있습니다.

```bash
npx vercel login
npx vercel link
```

Vercel 프로젝트의 `Settings > Environment Variables`에 [`env.example`](env.example)의 값을 등록합니다. 실제 토큰과 관리자 비밀번호는 파일이나 Git에 저장하지 않습니다.

필수 변수:

```txt
TURSO_DATABASE_URL
TURSO_AUTH_TOKEN
WEBHUG_BOOTSTRAP_ADMIN_PASSWORD
NEXT_PUBLIC_WEBHUG_SYNC_MODE=polling
NEXT_PUBLIC_WEBHUG_MEDIA_MODE=blob
AI_PROVIDER=mock
```

`Storage`에서 Blob 스토어를 생성해 프로젝트에 연결하면 `BLOB_READ_WRITE_TOKEN`이 자동으로 추가됩니다. 이후 프로덕션으로 배포합니다.

```bash
npx vercel --prod
```

저장소의 [`vercel.json`](../../vercel.json)은 한국에서 가까운 싱가포르 리전 `sin1`을 사용합니다.

## 3. 배포 확인

1. `/api/health`가 정상 응답하는지 확인합니다.
2. `admin`으로 로그인하고 관리자 비밀번호를 즉시 변경합니다.
3. 강사와 교육생 계정을 생성합니다.
4. 서로 다른 두 브라우저에서 같은 공유 코드에 참가합니다.
5. 카드 공개, 등록, 대장 수정, 지도 배치가 약 1초 안에 반영되는지 확인합니다.
6. 관리자 화면에서 동영상과 PDF를 업로드하고 재생/열기를 확인합니다.
7. 훈련 종료 후 기록과 AAR이 남는지 확인합니다.

무료 한도를 넘기거나 Vercel의 비상업적 이용 조건과 맞지 않게 되면 유료 서비스 또는 단일 VM 구성으로 이전해야 합니다.
