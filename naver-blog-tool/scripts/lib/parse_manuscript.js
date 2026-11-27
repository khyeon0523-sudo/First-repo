'use strict';

const TITLE_HEADER_RE = /^\[제목\s*후보/;
const TITLE_ITEM_RE = /^\d+\.\s*(.+)$/;
const BODY_START_RE = /^(-{3,}|={3,})\s*(아래부터\s*본문\s*)?(-{3,}|={3,})?$|^\[본문\]$/;
const TAG_HEADER_RE = /^\[?태그[^\]]*\]?\s*$/;
const HASHTAG_LINE_RE = /#\S+/;
const PHOTO_RE = /^\[사진\s*(\d+)[_\-]?\s*([^\]]*)\]\s*(\[내\s*사진\s*:?\s*([^\]]*)\])?\s*$/;
const BLOGGER_BLANK_RE = /\[블로거\s*직접\s*작성\s*:\s*[^\]]*\]/g;
const CATEGORY_RE = /카테고리\s*:\s*([^\(（\n]+)/;
const SUBTITLE_MARKER_RE = /^▶\s*(.+)$/;
const LIST_LINE_RE = /^(\*|-|✔️|✔|→|Q\.|A\.)/;
const PARENTHETICAL_RE = /^\(.*\)$/;
const SENTENCE_END_RE = /(다|요|음|함)\.$/;

function parseManuscript(raw) {
  const lines = raw.split(/\r?\n/);

  let titleHeaderIdx = lines.findIndex((l) => TITLE_HEADER_RE.test(l.trim()));
  if (titleHeaderIdx === -1) {
    titleHeaderIdx = 0;
  }
  const preamble = lines.slice(0, titleHeaderIdx).join('\n');
  const categoryMatch = preamble.match(CATEGORY_RE);
  const category = categoryMatch ? categoryMatch[1].trim() : null;

  let i = titleHeaderIdx + 1;
  const titleCandidates = [];
  while (i < lines.length) {
    const trimmed = lines[i].trim();
    const m = trimmed.match(TITLE_ITEM_RE);
    if (m) {
      titleCandidates.push(m[1].trim());
      i += 1;
      continue;
    }
    if (trimmed === '' && titleCandidates.length === 0) {
      i += 1;
      continue;
    }
    break;
  }

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (trimmed === '' || BODY_START_RE.test(trimmed)) {
      i += 1;
      continue;
    }
    break;
  }

  let tagHeaderIdx = -1;
  for (let j = lines.length - 1; j >= i; j -= 1) {
    if (TAG_HEADER_RE.test(lines[j].trim())) {
      tagHeaderIdx = j;
      break;
    }
  }

  let tags = [];
  let bodyEndIdx = lines.length;
  if (tagHeaderIdx !== -1) {
    bodyEndIdx = tagHeaderIdx;
    const tagText = lines.slice(tagHeaderIdx).join(' ');
    tags = (tagText.match(/#\S+/g) || []).map((t) => t.trim());
  }

  const bodyLines = lines.slice(i, bodyEndIdx);
  const bodyBlocks = buildBodyBlocks(bodyLines);

  const bloggerBlanks = [];
  for (const block of bodyBlocks) {
    if (block.type === 'paragraph' || block.type === 'subtitle') {
      const matches = block.text.match(BLOGGER_BLANK_RE);
      if (matches) bloggerBlanks.push(...matches);
    }
  }

  const photoNumbers = bodyBlocks
    .filter((b) => b.type === 'photo')
    .map((b) => b.number);

  return {
    category,
    titleCandidates,
    bodyBlocks,
    tags,
    bloggerBlanks,
    photoNumbers,
  };
}

function buildBodyBlocks(bodyLines) {
  const blocks = [];
  let n = 0;
  while (n < bodyLines.length) {
    const line = bodyLines[n];
    const trimmed = line.trim();

    if (trimmed === '') {
      n += 1;
      continue;
    }

    const photoMatch = trimmed.match(PHOTO_RE);
    if (photoMatch) {
      blocks.push({
        type: 'photo',
        number: photoMatch[1].padStart(2, '0'),
        desc: (photoMatch[2] || '').trim(),
        legacyDesc: (photoMatch[4] || '').trim() || null,
      });
      n += 1;
      continue;
    }

    const explicitSubtitle = trimmed.match(SUBTITLE_MARKER_RE);
    if (explicitSubtitle) {
      blocks.push({ type: 'subtitle', text: explicitSubtitle[1].trim(), confidence: 'high' });
      n += 1;
      continue;
    }

    const prevBlank = n === 0 || bodyLines[n - 1].trim() === '';
    const nextBlank = n + 1 >= bodyLines.length || bodyLines[n + 1].trim() === '';
    const looksLikeSubtitle =
      prevBlank &&
      nextBlank &&
      trimmed.length > 0 &&
      trimmed.length <= 40 &&
      !trimmed.startsWith('[') &&
      !LIST_LINE_RE.test(trimmed) &&
      !HASHTAG_LINE_RE.test(trimmed) &&
      !PARENTHETICAL_RE.test(trimmed) &&
      !SENTENCE_END_RE.test(trimmed);

    if (looksLikeSubtitle) {
      blocks.push({ type: 'subtitle', text: trimmed, confidence: 'low' });
      n += 1;
      continue;
    }

    blocks.push({ type: 'paragraph', text: trimmed });
    n += 1;
  }
  return blocks;
}

module.exports = { parseManuscript };
