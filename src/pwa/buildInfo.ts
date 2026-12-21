declare const __APP_VERSION_STAMP__: string | undefined;

export const APP_VERSION_STAMP =
  typeof __APP_VERSION_STAMP__ !== 'undefined' ? __APP_VERSION_STAMP__ : 'dev';
