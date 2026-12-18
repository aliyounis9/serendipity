import { LANGUAGES, MAX_LANGUAGES, languageNames, toggleLanguage } from "@/profiles/languages";

describe("languageNames", () => {
  test("shows names in the order the person picked them", () => {
    expect(languageNames(["en", "ar"])).toBe("English, Arabic");
  });

  test("shows nothing for no languages", () => {
    expect(languageNames([])).toBe("");
  });

  test("shows an unknown code as is instead of failing", () => {
    expect(languageNames(["en", "sw"])).toBe("English, sw");
  });
});

describe("toggleLanguage", () => {
  test("adds a language that isn't selected", () => {
    expect(toggleLanguage(["en"], "es")).toEqual(["en", "es"]);
  });

  test("removes a language that is selected", () => {
    expect(toggleLanguage(["en", "es"], "en")).toEqual(["es"]);
  });

  test("doesn't add past the limit", () => {
    const full = LANGUAGES.slice(0, MAX_LANGUAGES).map((language) => language.code);
    expect(toggleLanguage(full, "vi")).toEqual(full);
  });

  test("can still remove one at the limit", () => {
    const full = LANGUAGES.slice(0, MAX_LANGUAGES).map((language) => language.code);
    expect(toggleLanguage(full, full[0])).toEqual(full.slice(1));
  });
});

test("the list has the 20 languages the backend accepts, with no repeats", () => {
  const codes = LANGUAGES.map((language) => language.code);
  expect(new Set(codes).size).toBe(20);
});
