'use strict';

// 절대 규칙: 이 파일은 "발행" 버튼을 무력화하는 가드만 만든다.
// 이 파일이든 다른 어떤 파일이든, 발행 버튼을 실제로 클릭하는 함수를 추가하지 않는다.
// 가드를 느슨하게 하거나 우회하는 수정 금지 (naver-blog-tool/CLAUDE.md 참고).

const PUBLISH_LABELS = ['발행', '발행하기'];

/* istanbul ignore next -- 브라우저 컨텍스트에서 page.evaluate로 주입되어 실행됨 */
function installGuardInPage(publishLabels) {
  function isPublishEl(el) {
    if (!el || typeof el.textContent !== 'string') return false;
    const text = el.textContent.trim();
    return publishLabels.includes(text);
  }

  function neutralize(el) {
    try {
      el.setAttribute('data-naver-blog-tool-guard', 'blocked');
      el.setAttribute('aria-disabled', 'true');
      if ('disabled' in el) el.disabled = true;
      el.style.pointerEvents = 'none';
    } catch (e) {
      // best effort
    }
  }

  function scanAndNeutralize() {
    const candidates = document.querySelectorAll(
      'button, [role="button"], a, input[type="submit"]'
    );
    let found = 0;
    candidates.forEach((el) => {
      if (isPublishEl(el)) {
        neutralize(el);
        found += 1;
      }
    });
    return found;
  }

  const initialFound = scanAndNeutralize();

  if (!window.__ynkGuardInstalled) {
    const blockClick = (e) => {
      const target =
        e.target && e.target.closest
          ? e.target.closest('button, [role="button"], a, input[type="submit"]')
          : null;
      if (isPublishEl(target)) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        window.__ynkGuardBlockedCount = (window.__ynkGuardBlockedCount || 0) + 1;
        // eslint-disable-next-line no-console
        console.warn('[naver-blog-tool guard] 발행 버튼 클릭을 차단했습니다.');
      }
    };
    const blockKeydown = (e) => {
      if (e.key === 'Enter' && isPublishEl(document.activeElement)) {
        e.preventDefault();
        e.stopPropagation();
        window.__ynkGuardBlockedCount = (window.__ynkGuardBlockedCount || 0) + 1;
      }
    };

    document.addEventListener('click', blockClick, true);
    document.addEventListener('keydown', blockKeydown, true);

    const observer = new MutationObserver(() => scanAndNeutralize());
    observer.observe(document.documentElement, { childList: true, subtree: true });

    window.__ynkGuardInstalled = true;
  }

  return { initialFound, installed: true };
}

/**
 * 발행 버튼을 찾아 무력화하고(가능한 모든 발행 버튼에 disabled/pointer-events:none 적용),
 * 문서 전체에 클릭/엔터 캡처 가드를 건다. React 재렌더링에도 버티도록 MutationObserver로 재적용.
 * 설치 자체가 실패하면(예: evaluate 에러) 즉시 throw — 호출자는 이 폴더 작업을 중단해야 한다.
 */
async function installPublishGuard(page) {
  let result;
  try {
    result = await page.evaluate(installGuardInPage, PUBLISH_LABELS);
  } catch (err) {
    throw new Error(
      `[guard] 발행 버튼 차단 가드 설치 중 오류가 발생했습니다. 작업을 중단합니다: ${err.message}`
    );
  }
  if (!result || result.installed !== true) {
    throw new Error('[guard] 발행 버튼 차단 가드를 설치하지 못했습니다. 작업을 중단합니다.');
  }
  return result;
}

/**
 * 가드가 여전히 걸려 있는지 확인. 임시저장 직전에 반드시 한 번 더 호출해서 확인할 것.
 */
async function verifyPublishGuard(page) {
  const status = await page.evaluate(() => ({
    installed: window.__ynkGuardInstalled === true,
    blockedCount: window.__ynkGuardBlockedCount || 0,
  }));
  if (!status.installed) {
    throw new Error('[guard] 발행 버튼 차단 가드 검증에 실패했습니다. 작업을 중단합니다.');
  }
  return status;
}

module.exports = { installPublishGuard, verifyPublishGuard, PUBLISH_LABELS };
