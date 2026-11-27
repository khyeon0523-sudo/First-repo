#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { chromium } = require('playwright');

const { loadConfig, ROOT } = require('./lib/config');
const { parseManuscript } = require('./lib/parse_manuscript');
const { installPublishGuard } = require('./lib/guard');
const editor = require('./lib/naver_editor');
const state = require('./lib/state');

const PROFILE_DIR = path.join(ROOT, 'naver-profile');

function todayFolderName() {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

function parseArgs(argv) {
  const args = { all: false, status: false, date: null };
  for (const a of argv) {
    if (a === '--all') args.all = true;
    else if (a === '--status') args.status = true;
    else if (/^\d{6}$/.test(a)) args.date = a;
  }
  return args;
}

function listTopicFolders(dateFolderPath) {
  if (!fs.existsSync(dateFolderPath)) return [];
  return fs
    .readdirSync(dateFolderPath, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => path.join(dateFolderPath, d.name))
    .sort();
}

function findManuscriptPath(folderPath) {
  const p = path.join(folderPath, '원고.txt');
  return fs.existsSync(p) ? p : null;
}

function findThumbnailPath(folderPath) {
  const p = path.join(folderPath, '썸네일_최종.png');
  return fs.existsSync(p) ? p : null;
}

function findPhotoFile(folderPath, number) {
  const files = fs.readdirSync(folderPath);
  const n = parseInt(number, 10);
  const re = new RegExp(`^(사진\\s*)?0*${n}([_\\-\\s].*)?\\.[a-zA-Z0-9]+$`);
  const match = files.find((f) => re.test(f));
  return match ? path.join(folderPath, match) : null;
}

function askQuestion(rl, question) {
  return new Promise((resolve) => rl.question(question, resolve));
}

async function chooseTitle(rl, candidates, folderLabel) {
  console.log(`\n[${folderLabel}] 제목 후보:`);
  candidates.forEach((c, idx) => console.log(`  ${idx + 1}. ${c}`));
  while (true) {
    const answer = await askQuestion(rl, '몇 번으로 할까? 번호 입력: ');
    const n = parseInt(answer.trim(), 10);
    if (n >= 1 && n <= candidates.length) {
      return candidates[n - 1];
    }
    console.log(`1~${candidates.length} 사이 번호로 입력해줘.`);
  }
}

async function processFolder(page, rl, config, folderPath) {
  const label = path.basename(folderPath);
  const report = {
    folder: label,
    missingPhotos: [],
    bloggerBlanks: [],
    lowConfidenceSubtitles: [],
    thumbnailSet: false,
    tagsSet: false,
    tempSaved: false,
    error: null,
  };

  const manuscriptPath = findManuscriptPath(folderPath);
  if (!manuscriptPath) {
    report.error = '원고.txt를 찾지 못했어.';
    return report;
  }

  const raw = fs.readFileSync(manuscriptPath, 'utf8');
  const parsed = parseManuscript(raw);
  report.bloggerBlanks = parsed.bloggerBlanks;
  report.lowConfidenceSubtitles = parsed.bodyBlocks
    .filter((b) => b.type === 'subtitle' && b.confidence === 'low')
    .map((b) => b.text);

  if (parsed.titleCandidates.length === 0) {
    report.error = '제목 후보를 찾지 못했어 (원고.txt 형식을 확인해줘).';
    return report;
  }

  await editor.openWriteEditor(page, config);
  await editor.dismissContinueEditingPopupIfPresent(page);

  // 가드 설치 실패하면 이 폴더뿐 아니라 전체 실행을 중단해야 해서 여기서 그대로 throw한다.
  await installPublishGuard(page);
  state.markStepDone(folderPath, 'guard-installed');

  const title = await chooseTitle(rl, parsed.titleCandidates, label);
  await editor.setTitle(page, title);
  state.markStepDone(folderPath, 'title-set');

  for (const block of parsed.bodyBlocks) {
    if (block.type === 'photo') {
      const file = findPhotoFile(folderPath, block.number);
      if (file) {
        await editor.uploadPhoto(page, file);
      } else {
        report.missingPhotos.push(block.number);
      }
      continue;
    }
    if (block.type === 'subtitle') {
      await editor.toggleQuoteBlock(page);
      await editor.typeParagraph(page, block.text);
      await editor.toggleQuoteBlock(page);
      continue;
    }
    await editor.typeParagraph(page, block.text);
  }
  state.markStepDone(folderPath, 'body-typed');
  state.markStepDone(folderPath, 'photos-uploaded');

  const thumbnailPath = findThumbnailPath(folderPath);
  if (thumbnailPath) {
    const result = await editor.setRepresentativeThumbnail(page, thumbnailPath);
    report.thumbnailSet = result.done;
  }
  state.markStepDone(folderPath, 'thumbnail-set');

  if (parsed.category) {
    await editor.setCategory(page, parsed.category);
  }
  const tagsResult = await editor.setTags(page, parsed.tags);
  report.tagsSet = tagsResult.done;
  state.markStepDone(folderPath, 'tags-set');

  await editor.clickTempSave(page);
  report.tempSaved = true;
  state.markStepDone(folderPath, 'temp-saved');

  // 텍스트 전문 대조 1회
  try {
    const editorText = (await editor.readEditorText(page)).replace(/\s+/g, ' ');
    const expectedSnippets = parsed.bodyBlocks
      .filter((b) => b.type !== 'photo')
      .map((b) => b.text.replace(/\s+/g, ' '));
    const missingSnippets = expectedSnippets.filter((s) => s && !editorText.includes(s));
    if (missingSnippets.length > 0) {
      report.verificationMismatch = missingSnippets;
      // 실패한 부분(본문)만 1회 재시도
      for (const snippet of missingSnippets) {
        await editor.typeParagraph(page, snippet);
      }
      await editor.clickTempSave(page);
    }
  } catch (e) {
    report.verificationError = e.message;
  }
  state.markStepDone(folderPath, 'verified');

  return report;
}

function printReport(report) {
  console.log(`\n=== ${report.folder} 결과 ===`);
  if (report.error) {
    console.log(`  ❌ 오류: ${report.error}`);
    return;
  }
  console.log(`  임시저장: ${report.tempSaved ? '완료' : '실패'}`);
  console.log(`  대표이미지: ${report.thumbnailSet ? '지정됨' : '수동 지정 필요'}`);
  console.log(`  태그 입력: ${report.tagsSet ? '완료' : '수동 확인 필요 (셀렉터 미설정 가능)'}`);
  if (report.missingPhotos.length) {
    console.log(`  빈 사진 자리: ${report.missingPhotos.join(', ')}`);
  }
  if (report.bloggerBlanks.length) {
    console.log(`  [블로거 직접 작성] 빈칸 ${report.bloggerBlanks.length}개:`);
    report.bloggerBlanks.forEach((b) => console.log(`    - ${b}`));
  }
  if (report.lowConfidenceSubtitles.length) {
    console.log('  소제목으로 추정해 인용구 처리함 (확인 필요):');
    report.lowConfidenceSubtitles.forEach((s) => console.log(`    - ${s}`));
  }
  if (report.verificationMismatch) {
    console.log(`  ⚠ 텍스트 대조에서 ${report.verificationMismatch.length}군데 빠진 걸 재시도함`);
  }
  if (report.verificationError) {
    console.log(`  ⚠ 텍스트 대조 중 오류: ${report.verificationError}`);
  }
}

async function runStatus(config, dateFolderPath) {
  const folders = listTopicFolders(dateFolderPath);
  if (folders.length === 0) {
    console.log('해당 날짜 폴더에 글 주제 폴더가 없어.');
    return;
  }
  for (const folder of folders) {
    const progress = state.describeProgress(folder);
    console.log(`\n${path.basename(folder)}:`);
    console.log(`  완료: ${progress.done.join(', ') || '(없음)'}`);
    console.log(`  남음: ${progress.remaining.join(', ') || '(없음)'}`);
    console.log(`  상태: ${progress.finished ? '완료' : '진행 중/중단됨'}`);
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const config = loadConfig();
  const dateStr = args.date || todayFolderName();
  const dateFolderPath = path.join(config.postingRoot, dateStr);

  if (args.status) {
    await runStatus(config, dateFolderPath);
    return;
  }

  if (!fs.existsSync(PROFILE_DIR)) {
    console.error('로그인 세션이 없어. 먼저 `npm run login`으로 로그인부터 해줘.');
    process.exit(1);
  }

  const allFolders = listTopicFolders(dateFolderPath);
  if (allFolders.length === 0) {
    console.log(`${dateFolderPath}에 글 주제 폴더가 없어.`);
    return;
  }

  const maxPerDay = config.maxFoldersPerDay;
  let foldersToProcess = allFolders;
  let skipped = [];
  if (!args.all && allFolders.length > maxPerDay) {
    foldersToProcess = allFolders.slice(0, maxPerDay);
    skipped = allFolders.slice(maxPerDay);
  }

  console.log(`오늘(${dateStr}) 글 주제 폴더 ${allFolders.length}개 중 ${foldersToProcess.length}개 처리할게.`);
  if (skipped.length) {
    console.log(
      `스킵됨 (하루 ${maxPerDay}건 규칙): ${skipped.map((f) => path.basename(f)).join(', ')}`
    );
    console.log('전부 처리하려면 --all 플래그를 붙여줘.');
  }

  const context = await chromium.launchPersistentContext(PROFILE_DIR, { headless: false });
  const page = context.pages()[0] || (await context.newPage());
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  const reports = [];
  try {
    for (const folderPath of foldersToProcess) {
      try {
        const report = await processFolder(page, rl, config, folderPath);
        reports.push(report);
        printReport(report);
      } catch (err) {
        console.error(`\n[${path.basename(folderPath)}] 치명적 오류로 전체 실행을 중단해: ${err.message}`);
        throw err;
      }
    }
  } finally {
    rl.close();
    await context.close();
  }

  console.log('\n모든 작업 끝. 네이버 블로그에서 임시저장 목록을 직접 확인하고, 괜찮으면 네가 직접 발행해줘.');
}

main().catch((err) => {
  console.error('\nnaver_draft 실행 중 오류:', err.message);
  process.exit(1);
});
