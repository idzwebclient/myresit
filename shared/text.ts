/*! © Trulab Production. Developed by Trulab Studio Division. */
const LOWER = new Set(["bin", "binti", "bt", "bte", "a/l", "a/p", "@"]);

export function tidy(value: string) {
  const clean = value.replace(/\s+/g, " ").trim();
  const mixed = clean !== clean.toUpperCase() && clean !== clean.toLowerCase();
  return clean
    .split(" ")
    .map((word, i) => {
      const lower = word.toLowerCase();
      if (/\d/.test(word)) return word.toUpperCase();
      if (mixed && word.length >= 2 && word.length <= 4 && word === word.toUpperCase() && /[A-Z]/.test(word)) return word;
      if (i > 0 && LOWER.has(lower)) return lower;
      return lower.replace(/(^|[-(./])(\p{L})/gu, (_, mark: string, letter: string) => mark + letter.toUpperCase());
    })
    .join(" ");
}

export const upper = (value: string) => value.replace(/\s+/g, " ").trim().toUpperCase();
