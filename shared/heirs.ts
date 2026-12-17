/*! © Trulab Production. Developed by Trulab Studio Division. */
export const RELATIONS = ["Suami / isteri", "Anak", "Ibu / bapa", "Adik-beradik", "Lain-lain"] as const;
export const MAX_HEIRS = 3;
export type Heir = { name: string; ic_no: string; relation: (typeof RELATIONS)[number]; phone: string };
