/*! © Trulab Production. Developed by Trulab Studio Division. */
export const FEATURES = [
  {
    key: "agent",
    label: "Agent",
    text: "Agent daftar customer, senarai harga, komisen, pendapatan dan withdraw",
  },
] as const;

export type Feature = (typeof FEATURES)[number]["key"];

export const BASIC = ["Resit belian dan surat pajak", "Tuntutan kos", "Laporan dan backup"];

export const readFeatures = (raw: unknown): Feature[] => {
  try {
    const list = JSON.parse(String(raw ?? "[]"));
    return FEATURES.map((f) => f.key).filter((k) => Array.isArray(list) && list.includes(k));
  } catch {
    return [];
  }
};
