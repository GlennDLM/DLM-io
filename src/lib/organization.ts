/**
 * Organisatie: vakgebieden (masterplan §3.1), standaardafdelingen en de huidige medewerkers
 * (masterplan §3). Afdelingen en vakgebieden zijn daarna instelbaar via Instellingen → Organisatie.
 */
import type { Domain } from "./navigation";

export const WEEKDAYS = [
  { n: 1, short: "ma", long: "maandag" }, { n: 2, short: "di", long: "dinsdag" }, { n: 3, short: "wo", long: "woensdag" },
  { n: 4, short: "do", long: "donderdag" }, { n: 5, short: "vr", long: "vrijdag" }, { n: 6, short: "za", long: "zaterdag" },
  { n: 7, short: "zo", long: "zondag" },
] as const;

export const DEFAULT_DISCIPLINES: { key: string; name: string; domain: Domain | null }[] = [
  { key: "directie", name: "Directie en bedrijfsvoering", domain: null },
  { key: "sales", name: "Sales en accountmanagement", domain: null },
  { key: "webdesign", name: "Webdesign en development", domain: "web" },
  { key: "hosting", name: "Hosting en technisch beheer", domain: "web" },
  { key: "seo_geo", name: "SEO en GEO", domain: "web" },
  { key: "online_marketing", name: "Online marketing", domain: "social" },
  { key: "social_media", name: "Social media", domain: "social" },
  { key: "contentcreatie", name: "Contentcreatie", domain: "content" },
  { key: "fotografie", name: "Fotografie", domain: "content" },
  { key: "videografie", name: "Videografie", domain: "content" },
  { key: "vormgeving", name: "Grafische vormgeving", domain: "content" },
  { key: "advertising", name: "Advertising", domain: "social" },
  { key: "drone", name: "Drone", domain: "content" },
  { key: "ai", name: "AI en automatisering", domain: "web" },
  { key: "administratie", name: "Administratie en financiën", domain: null },
];

export const DEFAULT_DEPARTMENTS = ["Directie", "Web & AI", "Marketing & content", "Advertising", "Vormgeving"];

/** Huidige medewerkers (masterplan §3). Worden via Team → "Huidige medewerkers voorbereiden" als profiel klaargezet. */
export const CURRENT_EMPLOYEES: {
  firstName: string; lastName: string; jobTitle: string; department: string; roles: string[]; disciplines: string[]; manager?: string;
}[] = [
  { firstName: "Serena", lastName: "de Leo", jobTitle: "Eigenaresse", department: "Directie", roles: ["super_admin"], disciplines: ["directie", "sales"] },
  { firstName: "Arshed", lastName: "al Sawad", jobTitle: "Mede-eigenaar & dronepiloot", department: "Directie", roles: ["super_admin"], disciplines: ["directie", "drone", "administratie"] },
  { firstName: "Glenn", lastName: "Mulder", jobTitle: "Webdesigner & AI-specialist", department: "Web & AI", roles: ["admin"], disciplines: ["webdesign", "hosting", "seo_geo", "ai"], manager: "Serena de Leo" },
  { firstName: "Rianne", lastName: "Schaper", jobTitle: "Online marketeer & fotograaf", department: "Marketing & content", roles: ["medewerker", "teamlead"], disciplines: ["online_marketing", "social_media", "fotografie"], manager: "Serena de Leo" },
  { firstName: "Remke", lastName: "Huisman", jobTitle: "Online marketeer", department: "Marketing & content", roles: ["medewerker"], disciplines: ["online_marketing", "seo_geo", "social_media"], manager: "Rianne Schaper" },
  { firstName: "Isabel", lastName: "Redelaar", jobTitle: "Grafisch vormgever", department: "Vormgeving", roles: ["medewerker"], disciplines: ["vormgeving"], manager: "Serena de Leo" },
  { firstName: "Julia", lastName: "Bolk", jobTitle: "Content creator", department: "Marketing & content", roles: ["medewerker"], disciplines: ["contentcreatie", "social_media", "videografie"], manager: "Rianne Schaper" },
  { firstName: "Isa", lastName: "van der Laan", jobTitle: "Content creator", department: "Marketing & content", roles: ["medewerker"], disciplines: ["contentcreatie", "social_media", "videografie"], manager: "Rianne Schaper" },
  { firstName: "Dean", lastName: "Vermaas", jobTitle: "Advertising specialist", department: "Advertising", roles: ["medewerker"], disciplines: ["advertising"], manager: "Serena de Leo" },
];

export const fullName = (first: string, last: string) => [first.trim(), last.trim()].filter(Boolean).join(" ");

/** 2160 → "36", 2190 → "36,5" */
export const minutesToHours = (m: number | null | undefined) => (m == null ? "" : String(Math.round((m / 60) * 10) / 10).replace(".", ","));
export const hoursToMinutes = (v: string) => {
  const n = parseFloat(v.replace(",", "."));
  return isNaN(n) ? null : Math.round(n * 60);
};
