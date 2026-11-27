---
description: 오늘(또는 지정한 날짜) 네이버 블로그 원고를 에디터에 옮겨 임시저장까지 자동으로 해줘
---

`naver-blog-tool/` 안에서 실행하는 블로그 임시저장 자동화 명령이야.

1. 먼저 `naver-blog-tool/naver-profile/` 폴더가 있는지 확인해 (로그인 세션). 없으면
   `! node naver-blog-tool/scripts/naver_login.js`부터 안내하고 멈춰.
2. `naver-blog-tool/config.json`이 없으면 `config.example.json`을 복사해서 만들라고 안내하고 멈춰.
3. 인자로 날짜(YYMMDD)가 주어지면 그 날짜로, 없으면 오늘 날짜로 실행해:
   `! node naver-blog-tool/scripts/naver_draft.js $ARGUMENTS`
4. 실행 중 터미널에 제목 후보 선택 프롬프트가 뜨면, 네(사람)가 직접 번호를 골라야 해 —
   Claude가 대신 숫자를 추측해서 입력하지 마.
5. 끝나면 출력된 폴더별 보고(임시저장 여부, 빈 사진 번호, `[블로거 직접 작성]` 목록,
   소제목 확인 필요 목록, 대표이미지/태그 상태)를 한국어로 간결하게 요약해서 보여줘.
6. 이 명령은 **절대로 발행 버튼을 누르지 않아.** 임시저장까지만 하고, 발행은 사람이
   네이버 블로그에서 직접 확인 후 눌러야 한다고 항상 상기시켜줘.
7. 진행 상태만 보고 싶으면 `! node naver-blog-tool/scripts/naver_draft.js --status`를 대신 실행해.
