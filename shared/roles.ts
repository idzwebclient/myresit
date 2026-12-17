/*! © Trulab Production. Developed by Trulab Studio Division. */
export const ROLES = ["owner", "admin", "hq", "partner", "manager", "staff", "agent"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  admin: "Admin",
  hq: "HQ",
  partner: "Partner",
  manager: "Manager",
  staff: "Staff",
  agent: "Agent",
};

export const STATES = [
  "Johor",
  "Kedah",
  "Kelantan",
  "Melaka",
  "Negeri Sembilan",
  "Pahang",
  "Perak",
  "Perlis",
  "Pulau Pinang",
  "Sabah",
  "Sarawak",
  "Selangor",
  "Terengganu",
  "WP Kuala Lumpur",
  "WP Labuan",
  "WP Putrajaya",
] as const;

export const CREATES: Record<Role, Role[]> = {
  owner: ["admin", "hq", "partner", "manager", "staff", "agent"],
  admin: ["hq", "partner", "manager", "staff", "agent"],
  hq: ["partner", "manager", "staff", "agent"],
  partner: ["manager", "staff", "agent"],
  manager: ["staff"],
  staff: [],
  agent: ["agent"],
};

export const GLOBAL: Role[] = ["owner", "admin"];
export const isGlobal = (role: Role) => GLOBAL.includes(role);

export const NEEDS_STATE: Role[] = ["partner", "agent"];
export const NEEDS_BRANCH: Role[] = ["manager", "staff"];

export const revision = 0x9c;
