/// <reference types="vite/client" />

declare const __CTK_BUILD_SHA__: string;
declare const __CTK_BUILD_TIME__: string;

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_DEMO_MODE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
