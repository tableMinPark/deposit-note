import { parseRegistry, type RegistryText } from './registry-parse';
export interface RegistryResult extends RegistryText { pages: string[]; text: string; ocr: boolean }

/** 파일은 이 기기 안에서만 읽는다. 글자가 없는 스캔본은 그림에서 글자를 읽는다 */
export async function readRegistry(file: File, say: (t: string) => void, stopped: () => boolean): Promise<RegistryResult> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }), pdf = await task.promise;
  const pages: string[] = [], canvases: HTMLCanvasElement[] = [];
  let text = '';
  const n = Math.min(pdf.numPages, 20);
  for (let i = 1; i <= n && !stopped(); i++) {
    say(`${i} / ${n}쪽을 여는 중`);
    const page = await pdf.getPage(i), v = page.getViewport({ scale: 1 }), view = page.getViewport({ scale: 2000 / v.width });
    for (const it of (await page.getTextContent()).items) if ('str' in it) text += it.str + (it.hasEOL ? '\n' : ' ');
    const c = document.createElement('canvas'); c.width = view.width; c.height = view.height;
    await page.render({ canvas: c, viewport: view }).promise;
    canvases.push(c);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.8));
    if (blob) pages.push(URL.createObjectURL(blob));
  }
  void task.destroy();
  const ocr = text.replace(/\s/g, '').length < 100;
  if (ocr && !stopped()) {
    say('글자를 읽을 준비를 하는 중');
    const { createWorker } = await import('tesseract.js'), w = await createWorker('kor', 1, { workerPath: '/ocr/worker.min.js', corePath: '/ocr', langPath: '/ocr', workerBlobURL: false });
    try {
      for (let i = 0; i < canvases.length && !stopped(); i++) { say(`${i + 1} / ${canvases.length}쪽의 글자를 읽는 중`); text += (await w.recognize(canvases[i])).data.text + '\n'; }
    } finally { await w.terminate(); }
  }
  return { ...parseRegistry(text), pages, text, ocr };
}
