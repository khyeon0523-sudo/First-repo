'use strict';

// 네이버 블로그 에디터의 실제 CSS 셀렉터 모음.
//
// 아래 값들은 전부 "확인 필요(TODO)" 상태야 — 내(Claude)가 실제 네이버 에디터 화면을 본 적이
// 없어서 추측으로 채워 넣지 않았어. 처음 실행할 때 `npm run probe`로 후보 버튼/요소 목록을 뽑아서
// 이 파일의 TODO 값들을 실제 셀렉터로 바꿔줘야 동작해.
//
// 값을 채울 땐 되도록 안정적인 속성(aria-label, data-testid, role 등) 기준으로 적어줘.
// 발행 버튼 관련 셀렉터는 여기 적을 필요 없음 — guard.js는 텍스트("발행")로 찾기 때문에
// DOM 구조가 바뀌어도 계속 동작해.

module.exports = {
  // 블로그 홈에서 글쓰기 진입점 (openWriteEditor의 fallback 경로에서 사용)
  writeEntryLink: 'TODO: 예) a:has-text("글쓰기")',

  // "작성 중인 글이 있습니다" 팝업
  continueEditingPopup: {
    dialog: 'TODO: 예) .se-popup-dialog',
    cancelButton: 'TODO: 예) button:has-text("취소")',
  },

  title: {
    input: 'TODO: 예) .se-title-text',
  },

  body: {
    editorRoot: 'TODO: 예) .se-main-container',
    quoteToolbarButton: 'TODO: 예) button[data-name="quotation"]',
  },

  photo: {
    uploadToolbarButton: 'TODO: 예) button[data-name="image"]',
    fileInput: 'TODO: 예) input[type="file"]',
  },

  thumbnail: {
    setRepresentativeButton: 'TODO: 예) 사진 선택 후 나오는 "대표사진" 버튼',
  },

  category: {
    select: 'TODO',
  },

  tags: {
    input: 'TODO: 예) input.tag_input',
  },

  tempSaveButton: 'TODO: 예) button:has-text("저장")',
};
