import { toJpeg } from 'html-to-image';
import { jsPDF } from 'jspdf';

async function waitForImagesInContainer(container: HTMLElement): Promise<void> {
  const images = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    images.map(async (img) => {
      if (!img.complete) {
        await new Promise<void>((resolve) => {
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
        });
      }
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // Ignore decode errors so fallback renders cleanly
        }
      }
    })
  );
}

export interface PdfExportOptions {
  container: HTMLElement;
  filename: string;
  onProgress?: (current: number, total: number) => void;
}

export async function exportSheetsToPdf({
  container,
  filename,
  onProgress,
}: PdfExportOptions): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  await waitForImagesInContainer(container);

  // Give browser one paint frame after images decode
  await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

  const sheetNodes = Array.from(
    container.querySelectorAll<HTMLElement>('[data-pdf-sheet="true"]')
  );

  if (sheetNodes.length === 0) {
    throw new Error('PDF로 변환할 일력 페이지가 없습니다.');
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const total = sheetNodes.length;

  for (let i = 0; i < total; i++) {
    onProgress?.(i + 1, total);
    const node = sheetNodes[i];

    const dataUrl = await toJpeg(node, {
      quality: 0.96,
      pixelRatio: 2.5,
      backgroundColor: '#ffffff',
      width: 794,
      height: 1123,
      cacheBust: false,
    });

    if (i > 0) {
      pdf.addPage('a4', 'portrait');
    }

    pdf.addImage(dataUrl, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  }

  pdf.save(filename);
}
