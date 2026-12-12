export type LanguageDirection = "ltr" | "rtl";

export type LanguageConfig = {
  code: string;
  label: string;
  detect: string[];
  dir: LanguageDirection;
};

export const fallbackLng = "en";
export const supportedLngs = ["en"];

export const languagePath = (_lang: string, path: string) => path;

export const languageOptions = [
  {
    value: "en",
    label: "English",
  },
];

export function normalizeLanguage(_value?: string | null): string {
  return "en";
}

export function getLanguageDirection(_value?: string | null): LanguageDirection {
  return "ltr";
}
