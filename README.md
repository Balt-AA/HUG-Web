# Web-HUG

AI 기반 임시주거시설 운영 도상훈련 웹 프로그램입니다. 한 대의 Mac 또는 단일 클라우드 서버에서 Next.js, Socket.IO, SQLite를 실행하고 최대 15명 내외가 같은 훈련 세션에 실시간으로 참여하는 구성을 기본으로 합니다.

## 시스템 구성

- Next.js App Router UI와 API
- Socket.IO 훈련 방과 접속자 현황
- SQLite WAL 기반 계정, 훈련 세션, 명령 기록, AAR, 설문 저장
- HttpOnly 쿠키 로그인과 교육생, 강사, 관리자 권한
- 서버 로컬 파일 기반 오리엔테이션 동영상과 PDF
- 브라우저에는 현재 보고 있는 세션 사본만 보관
- 외부 접속은 Cloudflare Tunnel 사용, 공유기 포트 개방 불필요

훈련 변경은 세션 전체를 덮어쓰지 않고 카드 공개, 등록 수정, 자원 배치 같은 명령 단위로 서버에 저장됩니다. SQLite 트랜잭션이 명령 순서를 정하고 Socket.IO가 같은 공유 코드의 참가자에게 결과를 전파합니다.

## 요구 환경

- macOS
- Node.js 24 LTS 이상
- npm
- 외부 접속 시 `cloudflared`

## 최초 실행

```bash
npm install
cp .env.example .env.local
npm test
npm run build
npm start
```

브라우저에서 [http://127.0.0.1:3000](http://127.0.0.1:3000)을 엽니다.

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

서버를 다시 시작한 뒤 Mac의 로컬 IP를 확인합니다.

```bash
ipconfig getifaddr en0
```

교육생은 `http://MAC_IP:3000`으로 접속합니다. macOS 방화벽이 Node.js의 수신 연결을 물으면 허용합니다.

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

실제 운용자 피드백 수집에는 Render의 유료 웹 서비스 1개와 영구 디스크 1개 구성을 권장합니다. 저장소의 [`render.yaml`](render.yaml)은 다음 운영 조건을 미리 선언합니다.

- 한국 접속 지연을 줄이기 위한 싱가포르 리전
- Socket.IO와 SQLite를 함께 실행하는 단일 인스턴스
- DB, 계정, 훈련 기록, 업로드 자료를 보존하는 1GB 영구 디스크
- Mock AI와 외부 AI 전송 비활성화
- `/api/health` 상태 점검
- 훈련 중 예기치 않은 재시작을 막기 위한 자동 배포 비활성화

배포 순서:

1. 프로젝트를 비공개 GitHub 저장소에 push합니다. `data/`, `.env.local`, 관리자 비밀번호는 올리지 않습니다.
2. Render Dashboard에서 `New > Blueprint`를 선택하고 저장소를 연결합니다.
3. Blueprint 생성 중 `WEBHUG_BOOTSTRAP_ADMIN_PASSWORD`에 클라우드용 강한 최초 관리자 비밀번호를 입력합니다.
4. 배포가 끝나면 발급된 `https://...onrender.com` 주소에서 `admin`으로 로그인합니다.
5. `계정 관리`에서 강사와 교육생 계정을 만들고 서로 다른 두 브라우저로 같은 공유 훈련에 접속해 실시간 반영을 확인합니다.

클라우드 배포는 새 영구 디스크에서 시작하므로 현재 Mac의 계정과 비밀번호, 훈련 기록이 자동으로 복사되지 않습니다. 로컬 관리자 비밀번호도 변경되지 않습니다. 기존 데이터를 옮겨야 할 때는 서버를 멈춘 상태에서 `data/web-hug.db`와 `data/uploads/`를 클라우드 디스크로 이전해야 합니다.

`render.yaml`은 자동 배포를 끄도록 설정했습니다. 코드를 갱신할 때는 진행 중인 훈련이 없는지 확인한 뒤 Render Dashboard에서 수동 배포하십시오. 영구 디스크를 붙인 단일 인스턴스는 배포 시 잠시 재시작됩니다.

## 자동 시작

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

Render에서는 `npm run backup`으로 `/var/data/web-hug/backups/`에 논리 백업을 만든 뒤 정기적으로 외부 저장소로 내려받으십시오. 같은 디스크 안의 백업만으로는 디스크 전체 장애나 실수에 충분히 대비할 수 없습니다.

## 계정과 권한

- 교육생: 계정에 지정된 세대 공간배치 또는 이벤트 처리 메뉴
- 강사: 훈련 생성, 카드 공개, 전체 현황, 종료와 AAR
- 관리자: 강사 권한과 계정, seed, 교육 자료 관리

관리자는 `/admin/accounts`에서 계정을 생성, 수정, 비활성화하고 비밀번호를 재설정할 수 있습니다. 비밀번호는 8자 이상이어야 합니다.

## 훈련 진행

1. 강사가 공유 코드를 정해 새 훈련을 생성합니다.
2. 교육생은 발급받은 계정으로 로그인하고 공유 코드로 입장합니다.
3. 강사가 카드를 공개하면 같은 세션의 모든 화면에 즉시 반영됩니다.
4. 세대 담당자는 이재민 현황을 직접 작성하고 학교, 체육관, 운동장에 세대와 자원을 배치합니다.
5. 이벤트 담당자는 불편 접수 처리 대장을 직접 작성하고 필요한 자원을 배치합니다.
6. 강사 화면에서 접속 인원, 전체 도면, 운영 검증과 의사결정 로그를 확인합니다.
7. 강사가 훈련을 종료하면 서버가 기록과 AAR을 보존합니다.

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

```txt
data/web-hug.db          계정, 훈련, AAR, 설문
data/uploads/            동영상과 PDF
data/backups/            수동 백업
data/bootstrap-admin.txt 최초 관리자 정보
```

`data/`와 `.env.local`은 Git에 포함되지 않습니다.

## 검증

```bash
npm test
npx tsc --noEmit
npm run build
```

배포 전에는 관리자, 강사, 교육생 계정으로 각각 로그인하고 서로 다른 두 브라우저에서 같은 공유 코드에 입장해 카드 공개, 등록, 대장 수정, 자원 배치와 훈련 종료가 동시에 반영되는지 확인합니다.
