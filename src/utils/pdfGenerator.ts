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
const TARGET_IOS_SAFE_SCALE = 1.5;
const MAX_CANVAS_PIXELS = 12_000_000; // Conservative budget for iOS Safari canvas memory
const MIN_VALID_PDF_BYTES = 1000;

let libsPromise: Promise<
  [typeof import('html2canvas-pro'), typeof import('jspdf')]
> | null = null;

function loadPdfLibraries() {
  if (!libsPromise) {
    libsPromise = Promise.all([import('html2canvas-pro'), import('jspdf')]);
  }
  return libsPromise;
}

/** Preloads PDF modules when the report modal opens so iOS user-gesture timing stays tight on tap. */
export function preloadPdfLibraries(): void {
  void loadPdfLibraries().catch(() => {
    libsPromise = null;
  });
}

/**
 * Clones the A4 report element into a clean off-screen container directly on document.body
 * (outside any fixed/overflow-y-auto modal), renders it via html2canvas-pro + jsPDF
 * with iOS-safe scale (1.5), validates blob size (> 1000 bytes), and shares/saves the PDF.
 */
export async function exportReportElementToPdf(
  element: HTMLElement,
  filename: string
): Promise<PdfExportResult> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness issues
    }
  }

  const [{ default: html2canvas }, { jsPDF }] = await loadPdfLibraries();

  // Create a temporary off-screen host directly in document.body to avoid fixed/scroll modal clipping on iOS Safari
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.position = 'fixed';
  host.style.left = '-9999px';
  host.style.top = '0';
  host.style.width = `${RENDER_WIDTH_PX}px`;
  host.style.background = '#ffffff';
  host.style.color = '#0f172a';
  host.style.zIndex = '-1';
  host.style.pointerEvents = 'none';
  host.style.overflow = 'visible';
  host.style.maxHeight = 'none';

  const clonedElement = element.cloneNode(true) as HTMLElement;
  clonedElement.style.width = `${RENDER_WIDTH_PX}px`;
  clonedElement.style.maxWidth = `${RENDER_WIDTH_PX}px`;
  clonedElement.style.minWidth = `${RENDER_WIDTH_PX}px`;
  clonedElement.style.maxHeight = 'none';
  clonedElement.style.height = 'auto';
  clonedElement.style.overflow = 'visible';
  clonedElement.style.backgroundColor = '#ffffff';
  clonedElement.style.color = '#0f172a';
  clonedElement.style.border = 'none';
  clonedElement.style.borderRadius = '0';
  clonedElement.style.boxShadow = 'none';
  clonedElement.style.padding = '20px 24px';
  clonedElement.style.margin = '0';

  // Ensure nested tables / wrappers never clip horizontally or vertically
  clonedElement.querySelectorAll<HTMLElement>('.overflow-x-auto, .overflow-hidden').forEach((node) => {
    node.style.overflow = 'visible';
    node.style.maxHeight = 'none';
  });

  host.appendChild(clonedElement);
  document.body.appendChild(host);

  let canvas: HTMLCanvasElement | null = null;

  try {
    // Force layout calculation on the detached off-screen clone
    const rootRect = clonedElement.getBoundingClientRect();
    const clonedHeight = Math.max(
      Math.ceil(rootRect.height),
      clonedElement.scrollHeight,
      100
    );

    // Measure atomic row/section boundaries for clean A4 page breaks
    const atomicBlocks: BlockRange[] = [];
    clonedElement
      .querySelectorAll<HTMLElement>(
        'header, section > h2, .print-avoid-break, tbody tr, footer'
      )
      .forEach((node) => {
        const rect = node.getBoundingClientRect();
        if (rect.height > 0) {
          atomicBlocks.push({
            top: rect.top - rootRect.top,
            bottom: rect.bottom - rootRect.top,
          });
        }
      });

    // Safe scale for iOS Safari: default 1.5, reduced gracefully for very tall documents
    const maxSafeScale = Math.sqrt(
      MAX_CANVAS_PIXELS / (RENDER_WIDTH_PX * clonedHeight)
    );
    const scale = Math.max(1, Math.min(TARGET_IOS_SAFE_SCALE, maxSafeScale));

    canvas = await html2canvas(clonedElement, {
      scale,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      logging: false,
      scrollX: 0,
      scrollY: 0,
      width: RENDER_WIDTH_PX,
      height: clonedHeight,
      windowWidth: RENDER_WIDTH_PX,
      windowHeight: clonedHeight,
      onclone: (_clonedDoc, clonedTarget) => {
        const clonedHost = clonedTarget.parentElement;
        if (clonedHost) {
          clonedHost.style.position = 'absolute';
          clonedHost.style.left = '0px';
          clonedHost.style.top = '0px';
          clonedHost.style.zIndex = '99999';
        }
      },
    });

    if (!canvas || canvas.width === 0 || canvas.height === 0) {
      throw new Error('Порожній рендер сторінки звіту.');
    }

    const pdf: JsPDFType = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pxPerMm = canvas.width / CONTENT_WIDTH_MM;
    const maxPageHeightPx = Math.floor(CONTENT_HEIGHT_MM * pxPerMm);
    const cssToCanvasY = clonedHeight > 0 ? canvas.height / clonedHeight : scale;

    const canvasBlocks: BlockRange[] = atomicBlocks.map((b) => ({
      top: b.top * cssToCanvasY,
      bottom: b.bottom * cssToCanvasY,
    }));

    let currentY = 0;
    let pageIndex = 0;

    while (currentY < canvas.height - 2) {
      let sliceEndY = Math.min(currentY + maxPageHeightPx, canvas.height);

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

      const imgData = pageCanvas.toDataURL('image/jpeg', 0.92);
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

      pageCanvas.width = 0;
      pageCanvas.height = 0;

      currentY = sliceEndY;
      pageIndex += 1;
    }

    const rawBlob = pdf.output('blob');
    const pdfBlob =
      rawBlob && rawBlob.type === 'application/pdf'
        ? rawBlob
        : new Blob([rawBlob], { type: 'application/pdf' });

    if (!pdfBlob || pdfBlob.size <= MIN_VALID_PDF_BYTES) {
      throw new Error(
        'Не вдалося сформувати PDF-файл: документ вийшов порожнім.'
      );
    }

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
        // Pass ONLY { files: [pdfFile] } without title/text so iOS never replaces the PDF with a text snippet
        await navigator.share({ files: [pdfFile] });
        return 'shared';
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return 'cancelled';
        }
        // Fallback to direct download if Web Share fails
      }
    }

    pdf.save(filename);
    return 'saved';
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }
}
