'use strict';

const path = require('path');
const selectors = require('./selectors');
const { verifyPublishGuard } = require('./guard');

function assertSelectorReady(value, label) {
  if (typeof value === 'string' && value.startsWith('TODO')) {
    throw new Error(
      `[naver_editor] "${label}" 셀렉터가 아직 TODO 상태야. npm run probe로 확인하고 ` +
        `scripts/lib/selectors.js를 채운 뒤 다시 실행해줘.`
    );
  }
}

async function openWriteEditor(page, config) {
  if (config.writeUrl) {
    await page.goto(config.writeUrl, { waitUntil: 'domcontentloaded' });
    return;
  }
  assertSelectorReady(selectors.writeEntryLink, 'writeEntryLink');
  await page.goto(`https://blog.naver.com/${config.blogId}`, { waitUntil: 'domcontentloaded' });
  await page.click(selectors.writeEntryLink);
}

async function dismissContinueEditingPopupIfPresent(page) {
  const dialogSel = selectors.continueEditingPopup.dialog;
  const cancelSel = selectors.continueEditingPopup.cancelButton;
  if (dialogSel.startsWith('TODO') || cancelSel.startsWith('TODO')) {
    return false;
  }
  const dialog = await page.$(dialogSel);
  if (!dialog) return false;
  await page.click(cancelSel);
  return true;
}

async function setTitle(page, text) {
  assertSelectorReady(selectors.title.input, 'title.input');
  await page.click(selectors.title.input);
  await page.keyboard.type(text);
}

async function toggleQuoteBlock(page) {
  assertSelectorReady(selectors.body.quoteToolbarButton, 'body.quoteToolbarButton');
  await page.click(selectors.body.quoteToolbarButton);
}

async function typeParagraph(page, text) {
  assertSelectorReady(selectors.body.editorRoot, 'body.editorRoot');
  await page.click(selectors.body.editorRoot);
  await page.keyboard.type(text);
  await page.keyboard.press('Enter');
}

async function uploadPhoto(page, absoluteFilePath) {
  assertSelectorReady(selectors.photo.uploadToolbarButton, 'photo.uploadToolbarButton');
  assertSelectorReady(selectors.photo.fileInput, 'photo.fileInput');
  await page.click(selectors.photo.uploadToolbarButton);
  const input = await page.$(selectors.photo.fileInput);
  if (!input) {
    throw new Error('[naver_editor] 사진 업로드 input을 찾지 못했어.');
  }
  await input.setInputFiles(path.resolve(absoluteFilePath));
}

async function setRepresentativeThumbnail(page, absoluteFilePath) {
  const sel = selectors.thumbnail.setRepresentativeButton;
  if (sel.startsWith('TODO')) {
    return { done: false, reason: 'selector-not-configured' };
  }
  await uploadPhoto(page, absoluteFilePath);
  await page.click(sel);
  return { done: true };
}

async function setCategory(page, categoryName) {
  const sel = selectors.category.select;
  if (!categoryName || sel.startsWith('TODO')) {
    return { done: false, reason: 'selector-not-configured' };
  }
  await page.selectOption(sel, { label: categoryName }).catch(() => null);
  return { done: true };
}

async function setTags(page, tags) {
  const sel = selectors.tags.input;
  if (sel.startsWith('TODO')) {
    return { done: false, reason: 'selector-not-configured' };
  }
  await page.click(sel);
  for (const tag of tags) {
    await page.keyboard.type(tag.replace(/^#/, ''));
    await page.keyboard.press('Enter');
  }
  return { done: true };
}

async function readEditorText(page) {
  assertSelectorReady(selectors.body.editorRoot, 'body.editorRoot');
  return page.$eval(selectors.body.editorRoot, (el) => el.innerText || '');
}

/**
 * 임시저장 버튼을 누르기 직전에 반드시 가드를 다시 확인한다. 가드가 풀려 있으면
 * 절대 클릭하지 않고 throw — 발행 버튼을 잘못 누르는 사고를 막기 위한 마지막 방어선.
 */
async function clickTempSave(page) {
  await verifyPublishGuard(page);
  assertSelectorReady(selectors.tempSaveButton, 'tempSaveButton');
  await page.click(selectors.tempSaveButton);
}

module.exports = {
  openWriteEditor,
  dismissContinueEditingPopupIfPresent,
  setTitle,
  toggleQuoteBlock,
  typeParagraph,
  uploadPhoto,
  setRepresentativeThumbnail,
  setCategory,
  setTags,
  readEditorText,
  clickTempSave,
};
