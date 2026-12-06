export const AVERAGE_READING_WPM = 180;

const STRIP_HTML_RE = /<[^>]*>/g;
const STRIP_URLS_RE = /https?:\/\/\S+/gi;
const WORD_MATCH_RE = /[\p{L}\p{N}]+(?:[\u200c'-][\p{L}\p{N}]+)*/gu;

export function countWordsForReadTime(value: unknown): number {
  if (typeof value !== 'string') return 0;
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const plain = trimmed
    .replace(STRIP_HTML_RE, ' ')
    .replace(STRIP_URLS_RE, ' ')
    .replace(/&nbsp;/gi, ' ');
  const matches = plain.match(WORD_MATCH_RE);
  return matches ? matches.length : 0;
}

export function calculateReadTimeFromWordCount(wordCount: number): number {
  if (!Number.isFinite(wordCount) || wordCount <= 0) return 1;
  return Math.max(1, Math.ceil(wordCount / AVERAGE_READING_WPM));
}

export function calculateReadTimeFromTexts(texts: unknown[]): number {
  let totalWords = 0;
  for (const text of texts) {
    totalWords += countWordsForReadTime(text);
  }
  return calculateReadTimeFromWordCount(totalWords);
}

export function calculateResearchArticleReadTime(article: any): number {
  if (!article || typeof article !== 'object') return 1;
  const texts: unknown[] = [
    article.title,
    article.subtitle,
    article.summary,
    article.content || article.body,
  ];
  return calculateReadTimeFromTexts(texts);
}

export function calculateDepartmentResourceReadTime(resource: any): number {
  if (!resource || typeof resource !== 'object') return 1;
  const texts: unknown[] = [
    resource.title,
    resource.subtitle,
    resource.summary,
  ];

  const sections = Array.isArray(resource.sections) ? resource.sections : [];
  for (const section of sections) {
    if (!section || typeof section !== 'object') continue;
    texts.push(section.title, section.content);
    if (Array.isArray(section.keyPoints)) {
      for (const kp of section.keyPoints) {
        texts.push(kp);
      }
    }
    if (Array.isArray(section.blocks)) {
      for (const block of section.blocks) {
        if (!block || typeof block !== 'object') continue;
        texts.push(block.text, block.caption, block.title);
        if (Array.isArray(block.items)) {
          for (const item of block.items) {
            texts.push(item);
          }
        }
        if (Array.isArray(block.headers)) {
          for (const header of block.headers) {
            texts.push(header);
          }
        }
        if (Array.isArray(block.rows)) {
          for (const row of block.rows) {
            if (Array.isArray(row)) {
              for (const cell of row) {
                texts.push(cell);
              }
            }
          }
        }
      }
    }
  }

  return calculateReadTimeFromTexts(texts);
}
