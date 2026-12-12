import { createInstance, type TFunction } from "i18next";
import { fallbackLng } from "./util";

export type Dictionary = Record<string, string>;

export async function getDictionary(_lang?: string): Promise<Dictionary> {
  const dictionary = (await import("../../public/locales/en.json")).default as Dictionary;
  return dictionary;
}

export async function getT(lang: string = fallbackLng): Promise<TFunction> {
  const instance = createInstance();
  await instance.init({
    lng: lang,
    fallbackLng,
    resources: { [lang]: { translation: await getDictionary(lang) } },
    keySeparator: false,
    nsSeparator: false,
    interpolation: { escapeValue: false },
    initAsync: false,
    showSupportNotice: false,
  });
  return instance.t;
}
