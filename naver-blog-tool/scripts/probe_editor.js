#!/usr/bin/env node
'use strict';

// 최초 1회용 도구: 네이버 글쓰기 에디터를 열고, 눈에 보이는 버튼/링크 요소를 전부 뽑아서
// 보여준다. scripts/lib/selectors.js의 TODO 값들을 실제 셀렉터로 채울 때 참고용.
//
// 실행: npm run probe  (또는 node scripts/probe_editor.js)
// 네이버 로그인이 먼저 돼 있어야 함 (npm run login 먼저 실행).

const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { loadConfig } = require('./lib/config');

const PROFILE_DIR = path.join(__dirname, '..', 'naver-profile');

async function main() {
  const config = loadConfig();

  if (!fs.existsSync(PROFILE_DIR)) {
    console.error('로그인 세션이 없어. 먼저 `npm run login`으로 로그인부터 해줘.');
    process.exit(1);
  }

  const context = await chromium.launchPersistentContext(PROFILE_DIR, { headless: false });
  const page = context.pages()[0] || (await context.newPage());

  if (config.writeUrl) {
    await page.goto(config.writeUrl, { waitUntil: 'domcontentloaded' });
  } else if (config.blogId) {
    await page.goto(`https://blog.naver.com/${config.blogId}`, { waitUntil: 'domcontentloaded' });
    console.log('블로그 홈을 열었어. 직접 "글쓰기"로 들어가서 에디터 화면을 띄운 다음,');
    console.log('이 터미널로 돌아와서 Enter를 눌러줘.');
    await waitForEnter();
  } else {
    console.error('config.json에 writeUrl 또는 blogId 중 하나는 있어야 해.');
    process.exit(1);
  }

  console.log('\n에디터 화면이 열려 있는 상태에서 Enter를 누르면 버튼 목록을 뽑을게.');
  await waitForEnter();

  const elements = await page.evaluate(() => {
    const nodes = document.querySelectorAll(
      'button, [role="button"], a, input[type="submit"], input[type="file"]'
    );
    return Array.from(nodes)
      .filter((el) => el.offsetParent !== null || el.tagName === 'INPUT')
      .map((el) => ({
        tag: el.tagName.toLowerCase(),
        text: (el.textContent || '').trim().slice(0, 40),
        id: el.id || null,
        className: typeof el.className === 'string' ? el.className.slice(0, 80) : null,
        ariaLabel: el.getAttribute('aria-label'),
        dataName: el.getAttribute('data-name'),
        type: el.getAttribute('type'),
      }));
  });

  console.log(`\n찾은 요소 ${elements.length}개:\n`);
  elements.forEach((el, idx) => {
    console.log(
      `${idx + 1}. <${el.tag}> text="${el.text}" id=${el.id} class="${el.className}" ` +
        `aria-label=${el.ariaLabel} data-name=${el.dataName} type=${el.type}`
    );
  });

  console.log('\n이 목록을 보고 scripts/lib/selectors.js의 TODO 값들을 채워줘.');
  console.log('브라우저는 계속 열어둘게 — 더 살펴보고 Ctrl+C로 종료해줘.');
}

function waitForEnter() {
  return new Promise((resolve) => {
    process.stdin.resume();
    process.stdin.once('data', () => resolve());
  });
}

main().catch((err) => {
  console.error('probe_editor 실행 중 오류:', err.message);
  process.exit(1);
});
