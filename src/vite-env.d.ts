/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_STRYGONIA_EMAIL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
