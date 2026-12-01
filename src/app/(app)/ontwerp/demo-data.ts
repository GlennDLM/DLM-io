/**
 * FICTIEVE ONTWERPGEGEVENS – uitsluitend voor de ontwerppagina in ontwikkel- en
 * testomgevingen (masterplan-regel 10). Nooit importeren in echte modules.
 */
export const DEMO = {
  months: ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"],
  omzet: [18200, 19400, 21100, 20300, 22800, 23900, 21500, 19800, 24100, 25300, 24850, null],
  mrr: [9800, 10100, 10400, 10400, 10900, 11300, 11500, 11500, 12100, 12400, 12750, null],
  uren: [1, 1.5, 2, 0.5, 3, 1].map((x) => x),
  kpis: [
    { label: "Omzet november", value: "€ 24.850", delta: "+4,2% t.o.v. oktober", trend: [19, 21, 20, 22, 24, 21, 20, 24, 25, 24.8], up: true },
    { label: "MRR", value: "€ 12.750", delta: "+€ 350 t.o.v. oktober", trend: [10, 10.4, 10.4, 10.9, 11.3, 11.5, 11.5, 12.1, 12.4, 12.75], up: true },
    { label: "Actieve klanten", value: "64", delta: "+3 deze maand", trend: [55, 56, 58, 58, 59, 60, 61, 61, 62, 64], up: true },
    { label: "Openstaande offertes", value: "€ 18.450", delta: "7 offertes", trend: [12, 14, 11, 16, 15, 19, 17, 18, 20, 18.4], up: false },
  ],
  aandacht: [
    { tone: "danger" as const, text: "3 projecten over deadline", sub: "Website Bakkerij Noord, Huisstijl Van Dijk, SEO Q4" },
    { tone: "warning" as const, text: "5 goedkeuringen in afwachting", sub: "2 offertes, 2 uitgaven, 1 verlofaanvraag" },
    { tone: "warning" as const, text: "2 contracten lopen binnen 30 dagen af", sub: "Voorbeeldklant B.V., Studio Oost" },
    { tone: "accent" as const, text: "8 losse uren wachten op verwerking", sub: "Totaal 11,5 uur · 4 klanten" },
  ],
  capaciteit: [
    { team: "Webdesign", gepland: 28, beschikbaar: 32 },
    { team: "Marketing", gepland: 31, beschikbaar: 40 },
    { team: "Vormgeving", gepland: 35, beschikbaar: 32 },
    { team: "Contentcreatie", gepland: 24, beschikbaar: 40 },
    { team: "Advertising", gepland: 29, beschikbaar: 32 },
  ],
  losseUren: [
    { id: "1", klant: "Voorbeeldklant B.V.", werk: "Websiteaanpassing contactformulier", medewerker: "Glenn Mulder", uren: 1.5, status: "Ter beoordeling" },
    { id: "2", klant: "Voorbeeldklant B.V.", werk: "Extra advertentiecreative", medewerker: "Isabel Redelaar", uren: 0.5, status: "Ter beoordeling" },
    { id: "3", klant: "Studio Oost", werk: "Socialmedia-aanpassing", medewerker: "Remke Huisman", uren: 1, status: "Informatie nodig" },
    { id: "4", klant: "Bakkerij Noord", werk: "Menukaart PDF bijwerken", medewerker: "Isabel Redelaar", uren: 0.75, status: "Goedgekeurd" },
  ],
  klanten: [
    { id: "k1", naam: "Voorbeeldklant B.V.", branche: "Zakelijke dienstverlening", diensten: ["Web", "Marketing", "Ads"], manager: "Serena de Leo", mrr: 125000, gezondheid: "Goed", status: "Actief" },
    { id: "k2", naam: "Bakkerij Noord", branche: "Horeca", diensten: ["Web", "Content"], manager: "Rianne Schaper", mrr: 65000, gezondheid: "Aandacht", status: "Actief" },
    { id: "k3", naam: "Studio Oost", branche: "Creatief", diensten: ["Hosting"], manager: "Glenn Mulder", mrr: 4500, gezondheid: "Goed", status: "Actief" },
    { id: "k4", naam: "Van Dijk Installatie", branche: "Bouw & techniek", diensten: ["Vormgeving", "Drone"], manager: "Arshed al Sawad", mrr: 0, gezondheid: "Risico", status: "Project" },
    { id: "k5", naam: "Fietsplein Assen", branche: "Retail", diensten: ["SEO", "Ads", "Content"], manager: "Rianne Schaper", mrr: 98000, gezondheid: "Goed", status: "Actief" },
  ],
  project: {
    naam: "Nieuwe website + online marketing",
    klant: "Voorbeeldklant B.V.",
    leider: "Glenn Mulder",
    team: ["Glenn Mulder", "Rianne Schaper", "Isabel Redelaar", "Remke Huisman", "Dean Vermaas"],
    fases: [
      { naam: "Intake", status: "klaar" }, { naam: "Ontwerp", status: "klaar" }, { naam: "Development", status: "actief" },
      { naam: "Feedback", status: "open" }, { naam: "Livegang", status: "open" },
    ],
    urenBudget: 60, urenGeregistreerd: 41.5, deadline: "2027-01-20",
    taken: {
      "Te doen": [{ t: "Teksten diensten verwerken", who: "Glenn Mulder", tag: "Webdesign" }, { t: "Bannerbeelden aanleveren", who: "Isabel Redelaar", tag: "Vormgeving" }],
      "Mee bezig": [{ t: "Homepage development", who: "Glenn Mulder", tag: "Webdesign" }, { t: "Bedrijfsfoto's nabewerken", who: "Rianne Schaper", tag: "Fotografie" }],
      "Ter controle": [{ t: "Huisstijlconcept v2", who: "Isabel Redelaar", tag: "Vormgeving" }],
    } as Record<string, { t: string; who: string; tag: string }[]>,
  },
};
