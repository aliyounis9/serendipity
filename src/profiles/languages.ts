// Mirrors LanguageCode and MAX_LANGUAGES in backend/app/schemas.py.
export const LANGUAGES = [
  { code: "ar", name: "Arabic" },
  { code: "bn", name: "Bengali" },
  { code: "yue", name: "Cantonese" },
  { code: "zh", name: "Chinese (Mandarin)" },
  { code: "en", name: "English" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "hi", name: "Hindi" },
  { code: "it", name: "Italian" },
  { code: "ja", name: "Japanese" },
  { code: "ko", name: "Korean" },
  { code: "fa", name: "Persian" },
  { code: "pt", name: "Portuguese" },
  { code: "pa", name: "Punjabi" },
  { code: "ru", name: "Russian" },
  { code: "es", name: "Spanish" },
  { code: "tl", name: "Tagalog" },
  { code: "tr", name: "Turkish" },
  { code: "ur", name: "Urdu" },
  { code: "vi", name: "Vietnamese" },
];

export const MAX_LANGUAGES = 5;

// e.g. ["en", "ar"] -> "English, Arabic".
export function languageNames(codes: string[]): string {
  return codes
    .map((code) => LANGUAGES.find((language) => language.code === code)?.name ?? code)
    .join(", ");
}

// Adds or removes a language. Adding past the limit changes nothing.
export function toggleLanguage(selected: string[], code: string): string[] {
  if (selected.includes(code)) {
    return selected.filter((c) => c !== code);
  }
  if (selected.length >= MAX_LANGUAGES) {
    return selected;
  }
  return [...selected, code];
}
