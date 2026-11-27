# naver-blog-tool

네이버 블로그 원고를 에디터에 옮겨 **임시저장까지만** 자동으로 해주는 로컬 도구.
발행은 항상 사람이 직접 한다.

## 처음 설정

```
cd naver-blog-tool
npm install
cp config.example.json config.json   # postingRoot를 실제 OneDrive 경로로 수정
npm run login                         # 눈에 보이는 브라우저에서 직접 로그인
```

로그인 후에는 에디터의 실제 셀렉터를 확인해야 해(최초 1회):

```
npm run probe
```

출력된 버튼 목록을 보고 `scripts/lib/selectors.js`의 `TODO` 값들을 실제 셀렉터로 채워줘.

## 매일 쓰기

Claude Code에서 `/draft` (오늘 날짜) 또는 `/draft 261127` (지정 날짜),
또는 직접:

```
npm run draft            # 오늘 날짜, 하루 상한(기본 2건)까지
npm run draft -- --all   # 오늘 폴더가 2개보다 많아도 전부 처리
npm run status           # 진행 상태만 확인
```

## 안전장치

- 발행 버튼은 코드 레벨로 차단됨 (`scripts/lib/guard.js`) — 이 레포 코드에는 발행을
  클릭하는 기능 자체가 없음
- 네이버 아이디/비밀번호 저장 안 함 — 로그인은 항상 사람이 직접
- `naver-profile/`(로그인 세션), `config.json`(실제 경로)은 git에 올라가지 않음
- 원고·사진·실행 결과는 이 저장소 밖(OneDrive)에만 있고 절대 커밋되지 않음

자세한 규칙은 `CLAUDE.md` 참고.
