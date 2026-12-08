/**
 * OCR로 인식된 원문 텍스트에서 불필요한 페이지 번호, 특수기호를 제거하고
 * 학습 단위(단원/챕터)별 문자열 배열로 정제하는 파서 유틸리티 (레거시 리팩토링)
 */
const HEADER_EXCLUSION_REGEX =
  /^(목차|차례|contents|table of contents|머리말|프롤로그|index)(\s*[\(\[].*[\)\]])?$/i;
const TRAILING_DOTS_PAGE_REGEX = /[\.·\-~_]{2,}\s*\d+.*$/g;
const TRAILING_PAGE_NUM_REGEX = /\s+(p\.|page\s*)?\d+\s*$/i;

export function cleanChapterLine(rawLine: string): string | null {
  const trimmed = rawLine.trim();
  if (trimmed.length <= 1 || HEADER_EXCLUSION_REGEX.test(trimmed)) {
    return null;
  }

  const cleaned = trimmed
    .replace(TRAILING_DOTS_PAGE_REGEX, '')
    .replace(TRAILING_PAGE_NUM_REGEX, '')
    .trim();

  return cleaned.length > 1 ? cleaned : null;
}

export const parseTableOfContents = (rawText: string): string[] => {
  if (!rawText || rawText.trim().length === 0) {
    return [];
  }

  const cleanedChapters = rawText
    .split(/\r?\n/)
    .map(cleanChapterLine)
    .filter((line): line is string => line !== null);

  return Array.from(new Set(cleanedChapters));
};
