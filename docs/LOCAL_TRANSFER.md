# Web-HUG 다른 컴퓨터로 이전하기

이 문서는 새 Mac에서 Web-HUG를 새로 시작하는 방법과, 기존 계정·훈련 세션까지 그대로 옮기는 방법을 구분해 설명합니다.

## 1. 코드만 받아 새로 시작

Node.js 24를 설치한 뒤 터미널에서 실행합니다.

```bash
git clone --branch codex/webhug --single-branch https://github.com/Balt-AA/HUG-Web.git
cd HUG-Web
npm run setup:local
npm start
```

브라우저에서 `http://127.0.0.1:3000`을 엽니다. 첫 실행에서 새 관리자 계정이 만들어지고 로그인 정보는 `data/bootstrap-admin.txt`에 저장됩니다.

같은 네트워크의 교육생이 새 Mac으로 접속해야 한다면 설치할 때 다음 명령을 사용합니다.

```bash
npm run setup:lan
npm start
```

새 Mac의 IP는 macOS에서 `ipconfig getifaddr en0`으로 확인합니다. 교육생은 `http://새_MAC_IP:3000`으로 접속합니다.

## 2. 기존 계정과 훈련 기록도 이전

기존 컴퓨터의 프로젝트 폴더에서 다음 명령을 실행합니다. 서버가 실행 중이어도 SQLite 온라인 스냅샷으로 안전하게 생성됩니다.

```bash
npm run transfer:export
```

출력된 `tmp/transfers/web-hug-transfer-날짜.tar.gz` 파일을 AirDrop 또는 암호화 USB로 새 컴퓨터에 옮깁니다. 이 파일에는 다음 항목이 포함됩니다.

- 관리자·강사·교육생 계정과 비밀번호 해시
- 진행 중인 세션과 종료된 훈련 기록
- 의사결정 명령, AAR, WBLT 설문
- 업로드한 오리엔테이션 동영상과 PDF
- 존재하는 경우 최초 관리자 안내 파일

새 컴퓨터에서 먼저 코드를 설치하되 서버는 시작하지 않습니다.

```bash
git clone --branch codex/webhug --single-branch https://github.com/Balt-AA/HUG-Web.git
cd HUG-Web
npm run setup:local
npm run transfer:import -- ~/Downloads/web-hug-transfer-날짜.tar.gz
npm start
```

복원 명령은 전송 파일과 SQLite 무결성을 검사하고, 새 컴퓨터에 이미 있던 데이터는 `data/backups/pre-import-날짜/`에 보관합니다. 기존 계정의 아이디와 비밀번호는 그대로 유지되고, 이전 컴퓨터의 로그인 쿠키 세션만 보안을 위해 해제됩니다.

`.env.local`과 API 키는 전송 파일에 포함되지 않습니다. 새 컴퓨터에서 별도로 설정하십시오. 로컬 Mock AI만 사용할 때는 기본 설정 그대로 두면 됩니다.

## 3. 주의사항

- `data/`, `.env.local`, 전송용 `tar.gz` 파일은 Git에 올리지 않습니다.
- 두 컴퓨터에서 각각 로컬 SQLite를 실행하면 데이터가 자동 합쳐지지 않습니다. 실제 훈련 서버로 사용할 컴퓨터 한 대를 정해 참가자들이 그 주소로 접속해야 합니다.
- 복원할 때는 새 컴퓨터의 Web-HUG 서버를 먼저 종료해야 합니다.
- 이전이 끝나면 전송 파일을 안전한 백업 위치로 옮기거나 삭제합니다.

## 4. 다른 Codex에 요청할 문장

다른 컴퓨터의 Codex에서 새 작업을 시작한다면 아래 내용을 그대로 전달합니다.

```txt
Web-HUG 저장소를 이어서 작업해줘.
저장소: https://github.com/Balt-AA/HUG-Web.git
브랜치: codex/webhug
먼저 README.md와 docs/CODEX_HANDOFF.md, docs/LOCAL_TRANSFER.md를 읽어.
아직 clone하지 않았다면 해당 브랜치를 clone하고 npm run setup:local로 검증해.
기존 운영 데이터 전송 파일이 있으면 서버를 시작하기 전에 npm run transfer:import -- <파일경로>로 복원해.
data/, .env.local, 전송 파일은 절대 Git에 추가하지 마.
```
