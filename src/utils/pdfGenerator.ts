import type { jsPDF as JsPDFType } from 'jspdf';

export type PdfExportResult = 'shared' | 'saved' | 'cancelled';

interface BlockRange {
  top: number;
  bottom: number;
}

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const MARGIN_MM = 10;
const CONTENT_WIDTH_MM = A4_WIDTH_MM - MARGIN_MM * 2; // 190mm
const CONTENT_HEIGHT_MM = A4_HEIGHT_MM - MARGIN_MM * 2; // 277mm
const RENDER_WIDTH_PX = 794; // Standard A4 width at 96 DPI
const MAX_CANVAS_PIXELS = 14_000_000; // Safe margin below iOS Safari ~16.7M px canvas cap

/**
 * Renders an HTML report element into a multi-page A4 PDF with full Cyrillic support
 * via html2canvas-pro (Tailwind v4 oklch-compatible) + jsPDF.
 * Uses native Web Share API for files on mobile (iOS PWA / Android) with automatic
 * download fallback on desktop browsers.
 */
export async function exportReportElementToPdf(
  element: HTMLElement,
  filename: string
): Promise<PdfExportResult> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness errors in restricted environments
    }
  }

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas-pro'),
    import('jspdf'),
  ]);

  const estimatedHeight = Math.max(element.scrollHeight, 1123);
  const maxSafeScale = Math.sqrt(
    MAX_CANVAS_PIXELS / (RENDER_WIDTH_PX * estimatedHeight)
  );
  const scale = Math.max(1, Math.min(2, maxSafeScale));

  let clonedSheetHeight = 0;
  let atomicBlocks: BlockRange[] = [];

  const canvas = await html2canvas(element, {
    scale,
    useCORS: true,
    allowTaint: false,
    backgroundColor: '#ffffff',
    logging: false,
    windowWidth: RENDER_WIDTH_PX + 80,
    onclone: (clonedDoc, clonedEl) => {
      // Ensure ancestors of the cloned report sheet never clip its width or height
      let parent: HTMLElement | null = clonedEl.parentElement;
      while (parent && parent !== clonedDoc.body) {
        parent.style.overflow = 'visible';
        parent.style.maxHeight = 'none';
        parent.style.height = 'auto';
        parent.style.maxWidth = 'none';
        parent.style.width = 'auto';
        parent = parent.parentElement;
      }

      // Force crisp full-width A4 layout regardless of narrow mobile viewport
      clonedEl.style.width = `${RENDER_WIDTH_PX}px`;
      clonedEl.style.maxWidth = `${RENDER_WIDTH_PX}px`;
      clonedEl.style.minWidth = `${RENDER_WIDTH_PX}px`;
      clonedEl.style.backgroundColor = '#ffffff';
      clonedEl.style.color = '#0f172a';
      clonedEl.style.border = 'none';
      clonedEl.style.borderRadius = '0';
      clonedEl.style.boxShadow = 'none';
      clonedEl.style.padding = '20px 24px';
      clonedEl.style.margin = '0';

      // Prevent horizontal table clipping on mobile screens
      clonedEl.querySelectorAll<HTMLElement>('.overflow-x-auto').forEach((wrap) => {
        wrap.style.overflow = 'visible';
      });

      const rootRect = clonedEl.getBoundingClientRect();
      clonedSheetHeight = rootRect.height;

      const blocks: BlockRange[] = [];
      clonedEl
        .querySelectorAll<HTMLElement>(
          'header, section > h2, .print-avoid-break, tbody tr, footer'
        )
        .forEach((node) => {
          const rect = node.getBoundingClientRect();
          if (rect.height > 0) {
            blocks.push({
              top: rect.top - rootRect.top,
              bottom: rect.bottom - rootRect.top,
            });
          }
        });
      atomicBlocks = blocks;
    },
  });

  const pdf: JsPDFType = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pxPerMm = canvas.width / CONTENT_WIDTH_MM;
  const maxPageHeightPx = Math.floor(CONTENT_HEIGHT_MM * pxPerMm);
  const cssToCanvasY =
    clonedSheetHeight > 0 ? canvas.height / clonedSheetHeight : scale;

  const canvasBlocks: BlockRange[] = atomicBlocks.map((b) => ({
    top: b.top * cssToCanvasY,
    bottom: b.bottom * cssToCanvasY,
  }));

  let currentY = 0;
  let pageIndex = 0;

  while (currentY < canvas.height - 2) {
    let sliceEndY = Math.min(currentY + maxPageHeightPx, canvas.height);

    // Avoid slicing right through a table row or highlighted clinical entry
    if (sliceEndY < canvas.height) {
      let bestBreakY = sliceEndY;
      for (const block of canvasBlocks) {
        if (block.top < sliceEndY && block.bottom > sliceEndY) {
          if (block.top > currentY + maxPageHeightPx * 0.25) {
            bestBreakY = Math.min(bestBreakY, Math.floor(block.top) - 4);
          }
        }
      }
      if (bestBreakY > currentY + 100 && bestBreakY < sliceEndY) {
        sliceEndY = bestBreakY;
      }
    }

    const sliceHeightPx = Math.max(1, Math.round(sliceEndY - currentY));
    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = canvas.width;
    pageCanvas.height = sliceHeightPx;

    const ctx = pageCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      ctx.drawImage(
        canvas,
        0,
        Math.round(currentY),
        canvas.width,
        sliceHeightPx,
        0,
        0,
        canvas.width,
        sliceHeightPx
      );
    }

    const imgData = pageCanvas.toDataURL('image/jpeg', 0.94);
    const sliceHeightMm = sliceHeightPx / pxPerMm;

    if (pageIndex > 0) {
      pdf.addPage();
    }

    pdf.addImage(
      imgData,
      'JPEG',
      MARGIN_MM,
      MARGIN_MM,
      CONTENT_WIDTH_MM,
      sliceHeightMm,
      undefined,
      'FAST'
    );

    // Release temporary canvas memory immediately (important on iOS Safari)
    pageCanvas.width = 0;
    pageCanvas.height = 0;

    currentY = sliceEndY;
    pageIndex += 1;
  }

  // Release full source canvas memory
  canvas.width = 0;
  canvas.height = 0;

  const pdfBlob = pdf.output('blob');
  const pdfFile = new File([pdfBlob], filename, { type: 'application/pdf' });

  const canShareFile = (() => {
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.share !== 'function' ||
      typeof navigator.canShare !== 'function'
    ) {
      return false;
    }
    try {
      return navigator.canShare({ files: [pdfFile] });
    } catch {
      return false;
    }
  })();

  if (canShareFile) {
    try {
      await navigator.share({
        files: [pdfFile],
        title: 'Звіт для педіатра',
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to direct download if share fails (e.g. NotAllowedError)
    }
  }

  pdf.save(filename);
  return 'saved';
}
