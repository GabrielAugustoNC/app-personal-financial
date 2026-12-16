/// <reference types="vite/client" />

declare module '*.scss' {
  const content: string;
  export default content;
}

// Worker do pdf.js embutido como texto (?raw) — evita depender de um
// arquivo .mjs servido pelo backend (falha de MIME/worker clássico).
declare module 'pdfjs-dist/build/pdf.worker.min.mjs?raw' {
  const workerSource: string;
  export default workerSource;
}