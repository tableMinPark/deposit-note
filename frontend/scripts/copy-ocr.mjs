// 등기부 글자 읽기에 쓰는 파일을 public/ocr에 복사한다. 외부 서버를 거치지 않게 하려는 것이다
import { copyFileSync, mkdirSync } from 'node:fs';
const to = 'public/ocr'; mkdirSync(to, { recursive: true });
const core = ['tesseract-core-lstm', 'tesseract-core-simd-lstm', 'tesseract-core-relaxedsimd-lstm'].map((f) => `node_modules/tesseract.js-core/${f}.wasm.js`);
for (const f of ['node_modules/tesseract.js/dist/worker.min.js', ...core, 'node_modules/@tesseract.js-data/kor/4.0.0_best_int/kor.traineddata.gz']) copyFileSync(f, `${to}/${f.split('/').at(-1)}`);
