/// <reference types="vite/client" />

declare module '*.scss' {
  const content: string;
  export default content;
}

// Worker do pdf.js carregado como URL pelo Vite (query ?url).
declare module 'pdfjs-dist/build/pdf.worker.min.mjs?url' {
  const workerUrl: string;
  export default workerUrl;
}