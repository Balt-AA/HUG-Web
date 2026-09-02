# Web-HUG

AI 기반 임시주거시설 운영 도상훈련 웹 프로그램입니다. 로컬 Mac·Windows PC 또는 무료 서버리스 클라우드에서 최대 15명 내외가 같은 훈련 세션에 참여할 수 있습니다.

## 시스템 구성

- Next.js App Router UI와 API
- 로컬 환경의 Socket.IO 실시간 동기화
- Vercel 환경의 1초 간격 변경 로그 동기화
- SQLite 또는 Turso 기반 계정, 훈련 세션, 명령 기록, AAR, 설문 저장
- HttpOnly 쿠키 로그인과 교육생, 강사, 관리자 권한
- 로컬 파일 또는 Vercel Blob 기반 오리엔테이션 동영상과 PDF
- 브라우저에는 현재 보고 있는 세션 사본만 보관
- 외부 접속은 Cloudflare Tunnel 사용, 공유기 포트 개방 불필요

훈련 변경은 세션 전체를 덮어쓰지 않고 카드 공개, 등록 수정, 자원 배치 같은 명령 단위로 저장됩니다. DB 트랜잭션이 명령 순서를 정하고 같은 공유 코드의 참가자에게 결과를 전파합니다.

## 요구 환경

- macOS 또는 Windows 11
- Git
- Node.js 24 LTS 이상
- npm
- 외부 접속 시 `cloudflared`

## 최초 실행

새 컴퓨터에서는 Git과 Node.js 24를 설치하고 다음 한 명령을 실행하는 방법이 가장 간단합니다. PowerShell, macOS 터미널에서 같은 명령을 사용합니다.

```bash
npm run setup:local
npm start
```

같은 Wi-Fi/LAN의 다른 기기도 접속해야 한다면 `setup:local` 대신 `npm run setup:lan`을 사용합니다. 설치 명령은 `.env.local`이 없을 때만 생성하고, 의존성 설치·단위 테스트·프로덕션 빌드를 차례로 확인합니다.

각 단계를 직접 실행하려면 다음과 같습니다.

```bash
npm install
cp .env.example .env.local
npm test
npm run build
npm start
```

브라우저에서 [http://127.0.0.1:3000](http://127.0.0.1:3000)을 엽니다.

다른 컴퓨터로 코드와 운영 데이터를 옮기는 전체 절차는 [`docs/LOCAL_TRANSFER.md`](docs/LOCAL_TRANSFER.md)에 있습니다. 다른 Codex에서 개발을 계속할 때는 [`docs/CODEX_HANDOFF.md`](docs/CODEX_HANDOFF.md)를 먼저 읽게 하십시오.

최초 실행 시 관리자 계정 `admin`이 한 번 생성됩니다. `.env.local`의 `WEBHUG_BOOTSTRAP_ADMIN_PASSWORD`가 비어 있으면 임의 비밀번호가 다음 파일에 저장됩니다.

```txt
data/bootstrap-admin.txt
```

이 파일은 소유자만 읽을 수 있는 권한으로 생성됩니다. 로그인한 다음 `계정 관리`에서 관리자 비밀번호를 변경하고 강사 및 교육생 계정을 만드십시오. 비밀번호는 scrypt 해시로만 DB에 저장됩니다.

## 개발 실행

```bash
npm run dev
```

코드 변경을 감지해 서버를 다시 시작합니다. 개발 서버와 프로덕션 서버 모두 `server.ts`가 Next.js와 Socket.IO를 하나의 포트에서 실행합니다.

## 교육생 접속

### 같은 네트워크

`.env.local`에서 다음 값을 사용합니다.

```env
WEBHUG_HOST=0.0.0.0
PORT=3000
```

서버를 다시 시작한 뒤 서버 컴퓨터의 로컬 IP를 확인합니다.

```bash
# macOS
ipconfig getifaddr en0

# Windows PowerShell
ipconfig
```

교육생은 `http://서버_PC_IP:3000`으로 접속합니다. macOS 또는 Windows 방화벽이 Node.js의 수신 연결을 물으면 개인 네트워크에 한해 허용합니다.

### 인터넷에서 접속

테스트용 임시 주소:

```bash
brew install cloudflared
cloudflared tunnel --protocol http2 --url http://127.0.0.1:3000
```

출력되는 `https://...trycloudflare.com` 주소 하나를 참가자에게 공유합니다. 임시 터널은 프로세스를 종료하면 주소가 사라지므로 실제 교육에는 고정 도메인의 Named Tunnel을 권장합니다.

고정 주소 구성:

```bash
cloudflared tunnel login
cloudflared tunnel create web-hug
cloudflared tunnel route dns web-hug hug.example.org
```

[`ops/cloudflared/config.yml.example`](ops/cloudflared/config.yml.example)을 `~/.cloudflared/config.yml`로 옮겨 터널 ID, 인증서 경로, 도메인을 입력한 뒤 실행합니다.

```bash
cloudflared tunnel run web-hug
```

공유기에서 3000번 포트를 직접 개방하지 마십시오. 관리자 계정은 강한 비밀번호를 사용하고 macOS와 Node.js 보안 업데이트를 유지하십시오.

## 맥북 없이 외부 배포

### Vercel + Turso 무료 데모 (권장)

Oracle 계정 없이 Mac을 꺼 둔 채 피드백용 데모를 운영하려면 다음 구성을 사용합니다.

- Vercel Hobby: Next.js 화면과 API
- Turso Free: 계정, 공유 세션, 훈련 기록
- Vercel Blob: 동영상과 PDF
- Mock AI: 외부 AI 전송 없음

공개 데모: [https://hug-web-kappa.vercel.app](https://hug-web-kappa.vercel.app) (`AI_PROVIDER=mock`)

Vercel Hobby는 개인의 비상업적 용도에 한해 무료입니다. 연구·교육 피드백 데모가 이 조건에 맞는지 확인하고, 기관 정식 운영이나 상업적 이용으로 전환할 때는 유료 플랜 또는 자체 서버를 사용해야 합니다.

구성 순서:

1. Turso 무료 DB를 만들고 URL과 토큰을 발급합니다.
2. Vercel에 GitHub 저장소를 연결합니다.
3. Turso 환경변수와 12자 이상의 최초 관리자 비밀번호를 등록합니다.
4. Vercel Blob 스토어를 프로젝트에 연결합니다.
5. 싱가포르 리전으로 배포하고 두 브라우저에서 동시 반영을 확인합니다.

새 DB로 시작하거나 현재 로컬 계정·기록을 선택적으로 옮기는 전체 절차는 [`ops/vercel/README.md`](ops/vercel/README.md)에 있습니다. 로컬 DB 이전 파일은 계정 해시와 훈련 기록을 포함하므로 Git에 올리지 않습니다. 업로드한 동영상과 PDF는 배포 후 관리자 화면에서 다시 등록합니다.

## macOS 자동 시작

먼저 프로덕션 빌드를 만든 다음 현재 사용자용 LaunchAgent를 설치합니다.

```bash
npm run build
npm run service:install
```

Mac 로그인 시 서버가 자동으로 시작되고 비정상 종료 시 재시작됩니다. 로그는 `~/Library/Logs/WebHUG/`에 저장됩니다.

```bash
npm run service:remove
```

Named Tunnel도 항상 켜둘 경우 `cloudflared`를 별도 LaunchAgent 또는 Homebrew 서비스로 등록합니다.

## 백업과 복원

실행 중에도 안전한 SQLite 온라인 백업을 만들 수 있습니다.

```bash
npm run backup
```

백업은 `data/backups/날짜-시간/`에 DB와 업로드 자료를 저장합니다. 추가로 `data` 폴더 전체를 외장 저장장치에 주기적으로 복사하십시오.

복원할 때는 서버를 종료하고 선택한 백업의 `web-hug.db`와 `uploads`를 `data/` 아래에 되돌린 뒤 서버를 시작합니다.

다른 컴퓨터로 기존 계정과 훈련 기록까지 한 번에 옮길 때는 전송 명령을 사용합니다.

```bash
# 기존 컴퓨터: 실행 중에도 가능
npm run transfer:export

# 새 컴퓨터: 서버를 시작하지 않은 상태에서 실행
npm run transfer:import -- ~/Downloads/web-hug-transfer-날짜.tar.gz
```

전송 파일에는 계정 비밀번호 해시와 훈련 기록이 들어 있으므로 GitHub, 메일, 공개 드라이브에 올리지 말고 AirDrop 또는 암호화 저장장치로 전달하십시오. 복원 시 새 컴퓨터의 기존 데이터는 `data/backups/pre-import-날짜/`에 자동 백업됩니다.

Turso 배포에서는 `npm run backup` 대신 Turso 대시보드 또는 CLI의 백업·덤프 기능을 사용합니다. Blob 자료는 원본 파일도 별도로 보관하십시오.

## 계정과 권한

- 교육생: 계정에 지정된 세대 공간배치 또는 이벤트 처리 메뉴
- 강사: 훈련 생성, 카드 공개, 전체 현황, 종료와 AAR
- 관리자: 강사 권한과 계정, seed, 교육 자료 관리

관리자는 `/admin/accounts`에서 계정을 생성, 수정, 비활성화하고 비밀번호를 재설정할 수 있습니다. 비밀번호는 8자 이상이어야 합니다.

## 훈련 진행

1. 강사가 공유 코드를 정해 새 훈련을 생성합니다.
2. 교육생은 발급받은 계정으로 로그인하고 공유 코드로 입장합니다.
3. 강사가 카드를 공개하면 같은 세션의 모든 화면에 즉시 반영됩니다.
4. 새 세션은 세대 구성원을 연속으로 유지한 무작위 덱을 기본으로 사용하며, 강사는 특정 카드 번호를 직접 공개할 수도 있습니다.
5. 세대 담당자는 이재민 현황을 직접 작성하고 `행 저장`을 누른 뒤, 각 지도의 배치 대기 목록에서 세대를 학교, 체육관, 운동장에 배치합니다.
6. 체육관 수용구역은 1~50명 범위에서 설정하며 항상 1인당 2.6㎡로 계산됩니다.
7. 이벤트 담당자는 불편 접수 처리 대장을 직접 작성하고, 이벤트 카드의 권장 후보를 참고해 필요한 자원과 옥외 구역을 배치합니다.
8. 대장 입력은 저장 전 로컬 초안으로 유지되며 동시 수정이 발생하면 원격 내용과 내 내용 중 선택할 수 있습니다.
9. 강사 화면에서 접속 인원, 전체 도면, 운영 검증과 의사결정 로그를 확인합니다.
10. 강사가 훈련을 종료하면 서버가 기록과 AAR을 보존합니다.

## 훈련 데이터

```txt
public/seed/events.json
public/seed/households.json
public/seed/evacueeCards.json
public/seed/mapSpaces.json
```

기본 seed는 사례번호 124번까지 25가구 104명, 이재민 74명, 일시대피 여행객 30명과 이벤트 45개로 구성됩니다. 관리자 화면에서 JSON과 CSV를 검토하고 내보낼 수 있습니다.

## AI 설정

기본값은 외부 전송이 없는 Mock AI입니다.

```env
AI_PROVIDER=mock
OPENAI_API_KEY=
```

실제 API를 사용할 때만 키와 제공자를 설정합니다. 룰 엔진 점수와 핵심 경고는 AI와 무관하게 로컬에서 계산됩니다.

## 저장 위치

로컬 실행:

```txt
data/web-hug.db          계정, 훈련, AAR, 설문
data/uploads/            동영상과 PDF
data/backups/            수동 백업
data/bootstrap-admin.txt 최초 관리자 정보
```

Vercel 배포에서는 계정과 훈련 기록이 Turso에, 업로드 자료가 Vercel Blob에 저장됩니다. `data/`, `.env.local`, `tmp/`와 실제 배포 토큰은 Git에 포함되지 않습니다.

## 검증

```bash
npm test
npx tsc --noEmit
npm run build
```

배포 전에는 관리자, 강사, 교육생 계정으로 각각 로그인하고 서로 다른 두 브라우저에서 같은 공유 코드에 입장해 카드 공개, 등록, 대장 수정, 자원 배치와 훈련 종료가 동시에 반영되는지 확인합니다.
