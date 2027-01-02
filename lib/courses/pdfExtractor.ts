'use client';

export interface ExtractedPdfPage {
  pageNumber: number;
  text: string;
}

export interface ExtractedPdfResult {
  fileName: string;
  fileSizeBytes: number;
  totalPages: number;
  pages: ExtractedPdfPage[];
  totalWords: number;
  totalChars: number;
}

/**
 * Extracts text page-by-page from a PDF entirely inside the browser using pdfjs-dist.
 * This completely avoids serverless upload size limits (Vercel 4.5MB limit),
 * so teachers can drop 30-100+ page lecture PDFs seamlessly.
 */
export async function extractTextFromPdfFile(
  file: File,
  onProgress?: (currentPage: number, totalPages: number) => void,
): Promise<ExtractedPdfResult> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
  });

  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;
  const pages: ExtractedPdfPage[] = [];
  let totalChars = 0;
  let totalWords = 0;

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    onProgress?.(pageNum, totalPages);
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();

    // Preserve line breaks when Y-coordinate shifts significantly so headings/code stay readable
    let lastY: number | null = null;
    const lines: string[] = [];
    let currentLine = '';

    for (const item of textContent.items) {
      if (!('str' in item)) continue;
      const str = item.str;
      const y = Array.isArray(item.transform) ? item.transform[5] : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = str;
      } else {
        currentLine +=
          (currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ') ? ' ' : '') +
          str;
      }
      if (y !== null) lastY = y;
    }
    if (currentLine.trim()) lines.push(currentLine.trim());

    const pageText = lines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    pages.push({ pageNumber: pageNum, text: pageText });
    totalChars += pageText.length;
    totalWords += pageText ? pageText.split(/\s+/).filter(Boolean).length : 0;
  }

  await loadingTask.destroy();

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    totalPages,
    pages,
    totalWords,
    totalChars,
  };
}

export function buildRangeTextWithMarkers(
  pages: ExtractedPdfPage[],
  startPage: number,
  endPage: number,
  maxChars = 135_000,
): string {
  const full = pages
    .filter((p) => p.pageNumber >= startPage && p.pageNumber <= endPage && p.text.trim().length > 0)
    .map((p) => `--- PAGE ${p.pageNumber} ---\n${p.text}`)
    .join('\n\n');

  if (full.length <= maxChars) return full;

  // Smart sampling on the client so even a 500-page PDF stays well below Vercel's 4.5MB body limit
  const headSize = Math.floor(maxChars * 0.55);
  const midSize = Math.floor(maxChars * 0.25);
  const tailSize = maxChars - headSize - midSize;
  const midStart = Math.floor((full.length - midSize) / 2);

  return [
    full.slice(0, headSize),
    '\n\n[... középső kivonat a PDF-ből ...]\n\n',
    full.slice(midStart, midStart + midSize),
    '\n\n[... záró rész a PDF-ből ...]\n\n',
    full.slice(full.length - tailSize),
  ].join('');
}

export function buildExcerptForPhase(
  pages: ExtractedPdfPage[],
  pageStart: number,
  pageEnd: number,
  fallbackStart: number,
  fallbackEnd: number,
): string {
  let excerpt = buildRangeTextWithMarkers(pages, pageStart, pageEnd);
  // If the specific page range had very little text (e.g., diagram-heavy slide), expand by ±1 page
  if (excerpt.length < 400) {
    excerpt = buildRangeTextWithMarkers(
      pages,
      Math.max(fallbackStart, pageStart - 1),
      Math.min(fallbackEnd, pageEnd + 1),
    );
  }
  // Still empty -> fall back to full selected range slice
  if (excerpt.length < 150) {
    excerpt = buildRangeTextWithMarkers(pages, fallbackStart, fallbackEnd);
  }
  return excerpt.slice(0, 22_000);
}
