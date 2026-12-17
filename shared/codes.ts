/*! © Trulab Production. Developed by Trulab Studio Division. */
const SKIP = new Set(["SDN", "BHD", "BERHAD", "PLT", "BIN", "BINTI", "BT", "BTE", "AND", "DAN", "THE"]);
const SHARE = [[4], [2, 2], [2, 1, 1], [1, 1, 1, 1]];
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

const wordsOf = (text: string) =>
  text.toUpperCase().normalize("NFD").replace(/\bA\/[LP]\b/g, " ").replace(/[^A-Z\s]/g, " ").split(/\s+/).filter(Boolean);

function base(name: string, ignore: string) {
  const tail = name.split(" - ").pop() ?? name;
  const skip = new Set([...SKIP, ...wordsOf(ignore)]);
  const all = wordsOf(tail);
  const kept = all.filter((w) => !skip.has(w));
  const words = (kept.length ? kept : all.filter((w) => !SKIP.has(w))).slice(0, 4);
  if (!words.length) return "XXXX";
  const want = [...SHARE[words.length - 1]];
  const out = words.map(() => "");
  for (let left = 4, round = 0; left > 0 && round < 8; round++) {
    words.forEach((w, i) => {
      const take = Math.min(round === 0 ? want[i] : left, w.length - out[i].length, left);
      if (take > 0) {
        out[i] += w.slice(out[i].length, out[i].length + take);
        left -= take;
      }
    });
  }
  return out.join("").padEnd(4, "X");
}

export function makeCode(name: string, taken: Iterable<string>, ignore = "") {
  const used = new Set(taken);
  const first = base(name, ignore);
  if (!used.has(first)) return first;
  for (const a of LETTERS) if (!used.has(first.slice(0, 3) + a)) return first.slice(0, 3) + a;
  for (const a of LETTERS) for (const b of LETTERS) if (!used.has(first.slice(0, 2) + a + b)) return first.slice(0, 2) + a + b;
  for (const a of LETTERS) for (const b of LETTERS) for (const d of LETTERS) if (!used.has(first[0] + a + b + d)) return first[0] + a + b + d;
  throw new Error("Tiada kod lagi");
}

export function companyCode(name: string, taken: Iterable<string>) {
  const used = new Set(taken);
  const words = wordsOf(name).filter((w) => !SKIP.has(w));
  if (!words.length) return makeCode(name, used);
  const initials = words.map((w) => w[0]).join("").slice(0, 4);
  const first = initials.length > 1 ? initials : words[0].slice(0, 2).padEnd(2, "X");
  if (!used.has(first)) return first;
  if (first.length < 4) for (const a of LETTERS) if (!used.has(first + a)) return first + a;
  return makeCode(name, used);
}
