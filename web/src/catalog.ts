import type { GenerationRequest } from "./platformGeneration";
export type Model = {
  id: string;
  name: string;
  version?: string;
  voice?: string;
  description?: string;
  sourceUrl?: string;
  modelCardUrl?: string;
  license?: string;
  fleet?: string[];
};
export type Clip = {
  id: string;
  modelId: string;
  url: string;
  sourceLabel?: string;
  sourceUrl?: string;
  kind?: string;
};
export type Sample = {
  id: string;
  text: string;
  translation: string;
  pinyin?: string;
  notes?: string;
  sourceUrl?: string;
  title?: string;
  difficulty?: "challenging";
  listenFor?: string[];
  requests?: GenerationRequest[];
  clips: Clip[];
};
export type Language = {
  id: string;
  name: string;
  locale: string;
  samples: Sample[];
};
export type Catalog = {
  updatedAt: string;
  models: Model[];
  languages: Language[];
};

export function matchingVoices(
  voices: SpeechSynthesisVoice[],
  locale: string,
): SpeechSynthesisVoice[] {
  const language = locale.toLowerCase().split("-")[0];
  return voices
    .filter((v) => {
      const tag = v.lang.replace("_", "-").toLowerCase();
      if (language === "zh")
        return (
          /^(zh|cmn)(-|$)/.test(tag) &&
          !/-(hk|mo|yue|wuu|nan|hak)(-|$)/.test(tag)
        );
      return tag.split("-")[0] === language;
    })
    .sort(
      (a, b) =>
        Number(b.lang.toLowerCase() === locale.toLowerCase()) -
          Number(a.lang.toLowerCase() === locale.toLowerCase()) ||
        Number(b.localService) - Number(a.localService),
    );
}
