function env(name: keyof ImportMetaEnv, fallback: string): string {
  return import.meta.env[name] || fallback;
}

export const STRYGONIA_EMAIL = env("VITE_STRYGONIA_EMAIL", "contact@strygonia.com");
