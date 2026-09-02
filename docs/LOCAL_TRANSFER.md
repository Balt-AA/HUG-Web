# Web-HUG를 Mac에서 Windows로 이전하기

이 문서는 기존 Mac의 Web-HUG 코드와 계정·훈련 세션·업로드 자료를 Windows 11 PC로 옮기는 절차입니다. SQLite 데이터베이스 파일은 Mac과 Windows 사이에서 그대로 호환됩니다.

## 1. Windows 준비

Windows에 Git과 Node.js 24를 설치합니다. 프로젝트는 OneDrive 동기화 폴더를 피하고 `C:\Users\사용자명\Web-HUG` 같은 일반 로컬 폴더에 둡니다. PowerShell에서 실행합니다.

```powershell
git clone --branch codex/webhug --single-branch https://github.com/Balt-AA/HUG-Web.git
cd HUG-Web
npm run setup:local
```

기존 운영 데이터를 옮기지 않고 새로 시작할 때만 `npm start`를 실행합니다. 첫 실행에서 새 관리자 계정이 만들어지고 로그인 정보는 `data\bootstrap-admin.txt`에 저장됩니다.

같은 네트워크의 교육생이 Windows PC로 접속해야 한다면 `setup:local` 대신 다음 명령을 사용합니다.

```powershell
npm run setup:lan
```

## 2. 기존 Mac에서 운영 데이터 내보내기

기존 Mac의 프로젝트 폴더에서 다음 명령을 실행합니다. 서버가 실행 중이어도 SQLite 온라인 스냅샷으로 안전하게 생성됩니다.

```bash
npm run transfer:export
```

출력된 `tmp/transfers/web-hug-transfer-날짜.tar.gz` 파일을 USB 메모리, 외장 SSD 또는 접근이 제한된 개인 저장공간으로 Windows PC에 옮깁니다. 이 파일에는 다음 항목이 포함됩니다.

- 관리자·강사·교육생 계정과 비밀번호 해시
- 진행 중인 세션과 종료된 훈련 기록
- 의사결정 명령, AAR, WBLT 설문
- 업로드한 오리엔테이션 동영상과 PDF
- 존재하는 경우 최초 관리자 안내 파일

## 3. Windows에서 기존 데이터 복원

Windows에서 1단계 설치를 마친 뒤 서버를 시작하지 않은 상태로 PowerShell에서 실행합니다.

```powershell
npm run transfer:import -- "$HOME\Downloads\web-hug-transfer-날짜.tar.gz"
npm start
```

복원 명령은 Mac에서 만든 전송 파일과 SQLite 무결성을 검사합니다. Windows에 이미 데이터가 있으면 `data\backups\pre-import-날짜\`에 자동 보관합니다. 기존 계정의 아이디와 비밀번호는 그대로 유지되고, Mac의 로그인 쿠키 세션만 보안을 위해 해제됩니다.

브라우저에서 `http://127.0.0.1:3000`을 엽니다. LAN 모드에서는 Windows PowerShell의 `ipconfig`에서 IPv4 주소를 확인하고 교육생에게 `http://IPv4주소:3000`을 안내합니다. Windows Defender 방화벽 창이 나타나면 개인 네트워크의 Node.js 수신 연결만 허용합니다.

`.env.local`과 API 키는 전송 파일에 포함되지 않습니다. Windows에서 별도로 설정하십시오. 로컬 Mock AI만 사용할 때는 기본 설정 그대로 두면 됩니다.

## 4. 주의사항

- `data/`, `.env.local`, 전송용 `tar.gz` 파일은 Git에 올리지 않습니다.
- Mac과 Windows에서 각각 로컬 SQLite를 실행하면 데이터가 자동 합쳐지지 않습니다. 이전 후에는 Windows PC 한 대를 실제 훈련 서버로 정합니다.
- 복원할 때는 Windows의 Web-HUG 서버를 먼저 종료해야 합니다.
- 프로젝트를 OneDrive 실시간 동기화 폴더에서 직접 실행하지 않습니다. SQLite WAL 파일이 동기화 프로그램과 충돌할 수 있습니다.
- 이전이 끝나면 전송 파일을 안전한 백업 위치로 옮기거나 삭제합니다.

## 5. 다른 Codex에 요청할 문장

다른 컴퓨터의 Codex에서 새 작업을 시작한다면 아래 내용을 그대로 전달합니다.

```txt
Mac에서 이전한 Web-HUG를 이 Windows 컴퓨터에서 이어서 작업해줘.
저장소: https://github.com/Balt-AA/HUG-Web.git
브랜치: codex/webhug
먼저 README.md와 docs/CODEX_HANDOFF.md, docs/LOCAL_TRANSFER.md를 읽어.
아직 clone하지 않았다면 해당 브랜치를 clone하고 Windows PowerShell에서 npm run setup:local로 검증해.
기존 운영 데이터 전송 파일이 있으면 서버를 시작하기 전에 npm run transfer:import -- <파일경로>로 복원해.
data/, .env.local, 전송 파일은 절대 Git에 추가하지 마.
```
