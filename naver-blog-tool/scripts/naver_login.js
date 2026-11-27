#!/usr/bin/env node
'use strict';

// 네이버 로그인은 항상 사람이 직접 한다. 이 스크립트는 아이디/비밀번호를 받거나 저장하지 않고,
// 눈에 보이는 브라우저 창을 띄워 로그인 화면으로 이동시킬 뿐이다. 로그인/2단계인증은
// 화면에서 직접 완료한 뒤 터미널로 돌아와 Enter를 눌러줘.

const { chromium } = require('playwright');
const path = require('path');

const PROFILE_DIR = path.join(__dirname, '..', 'naver-profile');

async function main() {
  console.log('전용 브라우저 프로필로 네이버 로그인 창을 열게.');
  console.log(`세션 저장 위치: ${PROFILE_DIR} (이 폴더는 git에 올라가지 않아)\n`);

  const context = await chromium.launchPersistentContext(PROFILE_DIR, { headless: false });
  const page = context.pages()[0] || (await context.newPage());
  await page.goto('https://nid.naver.com/nidlogin.login', { waitUntil: 'domcontentloaded' });

  console.log('브라우저 창에서 아이디/비밀번호, 필요하면 2단계 인증까지 직접 완료해줘.');
  console.log('로그인이 끝났으면 이 터미널로 돌아와서 Enter를 눌러줘.');
  await waitForEnter();

  const loggedIn = await checkLoggedIn(page);
  if (loggedIn) {
    console.log('\n✓ 로그인 세션 저장 완료');
  } else {
    console.log(
      '\n로그인이 아직 안 된 것처럼 보여. 브라우저에서 로그인 상태를 확인하고 ' +
        '다시 Enter를 눌러주거나, 다시 실행해줘.'
    );
  }

  await context.close();
}

async function checkLoggedIn(page) {
  // 로그아웃 링크 존재 여부로 추정 — 네이버 네이버닷컴 상단 UI가 바뀌면 안 맞을 수 있어.
  // 확실하지 않은 부분: 첫 실행 때 실제로 맞는지 확인하고, 안 맞으면 이 셀렉터를 고쳐줘.
  try {
    await page.goto('https://www.naver.com', { waitUntil: 'domcontentloaded' });
    const logoutLink = await page.$('a[href*="nid.naver.com/nidlogin.logout"]');
    return Boolean(logoutLink);
  } catch (e) {
    return false;
  }
}

function waitForEnter() {
  return new Promise((resolve) => {
    process.stdin.resume();
    process.stdin.once('data', () => resolve());
  });
}

main().catch((err) => {
  console.error('로그인 스크립트 실행 중 오류:', err.message);
  process.exit(1);
});
