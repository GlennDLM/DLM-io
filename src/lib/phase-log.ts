/**
 * Wat er per fase is gebouwd en waar je het in de Workspace vindt (pagina Fases).
 * Bij iedere nieuwe fase wordt hier een blok toegevoegd, naast docs/fases/FASE-xx.md.
 * `permission`: de link is alleen klikbaar voor wie het onderdeel mag zien (de pagina zelf controleert altijd opnieuw).
 */
import type { Permission } from "@/lib/permissions";

export type PhaseItem = { what: string; where: string; href?: string; permission?: Permission };
export type PhaseLog = { nr: number; title: string; version: string; status: "Live" | "Gebouwd"; date: string; items: PhaseItem[] };

export const PHASE_LOG: PhaseLog[] = [
  {
    nr: 1, title: "Technisch fundament en designsysteem", version: "0.1.0–0.5.0", status: "Live", date: "2026",
    items: [
      { what: "Huisstijl, lettertype Lufga, licht en donker thema, dienstkleuren", where: "Overal; thema en kleuren via je profielmenu → Mijn account", href: "/account" },
      { what: "Menu, bovenbalk met + Nieuw, meldingen en zoeken met Ctrl+K", where: "Linkermenu en bovenbalk" },
      { what: "Bedrijfsgegevens met wijzigingshistorie", where: "Instellingen", href: "/instellingen", permission: "instellingen.bekijken" },
      { what: "Logboek (auditlog) dat niet te bewerken is", where: "Instellingen → Logboek", href: "/auditlog", permission: "auditlog.bekijken" },
      { what: "Componenten en ontwerpen", where: "/ontwerp (alleen ontwikkel- en testomgeving)" },
    ],
  },
  {
    nr: 2, title: "Authenticatie, rollen en rechten", version: "0.6.0", status: "Live", date: "2026",
    items: [
      { what: "Inloggen met tweestapsverificatie, wachtwoord wijzigen, actieve sessies", where: "Profielmenu → Mijn account", href: "/account" },
      { what: "Gebruikers uitnodigen, rollen toekennen, blokkeren", where: "Instellingen → Gebruikers", href: "/gebruikers", permission: "gebruikers.bekijken" },
      { what: "Rollen en rechtenmatrix (onderdeel, handeling, bereik)", where: "Instellingen → Rollen & rechten", href: "/rollen", permission: "rollen.bekijken" },
      { what: "Beveiligingsbeleid en sessies", where: "Instellingen → Beveiliging", href: "/beveiliging", permission: "beveiliging.bekijken" },
      { what: "Verwijderde gegevens herstellen", where: "Instellingen → Prullenbak", href: "/prullenbak", permission: "prullenbak.bekijken" },
    ],
  },
  {
    nr: 3, title: "Medewerkers en persoonlijke dashboards", version: "0.7.0", status: "Live", date: "2026",
    items: [
      { what: "Persoonlijk dashboard met verplaatsbare widgets", where: "Dashboard (knop Aanpassen)", href: "/" },
      { what: "Collega's en profielpagina's, profielfoto's", where: "Team", href: "/team" },
      { what: "Afdelingen en vakgebieden (met dienstkleur)", where: "Instellingen → Organisatie", href: "/organisatie", permission: "instellingen.bekijken" },
    ],
  },
  {
    nr: 4, title: "CRM en klantdossiers", version: "0.8.0–0.8.1", status: "Live", date: "2026",
    items: [
      { what: "Klantenoverzicht met zoeken, filters, CSV-import en -export", where: "Klanten", href: "/klanten", permission: "klanten.bekijken" },
      { what: "Klantkaart: contactpersonen, communicatie, historie, vestigingen, websites, klantgezondheid, team", where: "Klanten → klik op een klant" },
      { what: "Alle contactpersonen", where: "Klanten → Contactpersonen", href: "/klanten/contactpersonen", permission: "klanten.bekijken" },
    ],
  },
  {
    nr: 5, title: "Takenmanagement en communicatie", version: "0.9.0", status: "Live", date: "2026",
    items: [
      { what: "Je eigen taken, deadlines en ter controle", where: "Mijn werk", href: "/mijn-werk" },
      { what: "Takenlijst en kanbanbord, subtaken, checklist, reacties, terugkerende taken", where: "Mijn werk → Taken", href: "/taken", permission: "taken.bekijken" },
      { what: "Meldingen en e-mailvoorkeuren", where: "Bel rechtsboven; voorkeuren in Mijn account", href: "/meldingen" },
    ],
  },
  {
    nr: 6, title: "Projectmanagement", version: "0.10.0", status: "Live", date: "2026",
    items: [
      { what: "Projecten met fases, mijlpalen, opleveringen, team en budget", where: "Projecten", href: "/projecten", permission: "projecten.bekijken" },
      { what: "Projecttemplates (8 standaard)", where: "Projecten → Projecttemplates", href: "/projecten/templates", permission: "projecten.bekijken" },
      { what: "Projecten van een klant", where: "Klantkaart → tabblad Projecten" },
    ],
  },
  {
    nr: 7, title: "Planning, urenregistratie en losse uren", version: "0.11.0", status: "Live", date: "2026",
    items: [
      { what: "Timer, uren boeken en overzicht", where: "Planning & uren → Urenregistratie", href: "/uren", permission: "uren.bekijken" },
      { what: "Uren goedkeuren", where: "Planning & uren → Goedkeuren", href: "/uren/goedkeuren", permission: "uren.goedkeuren" },
      { what: "Losse uren en meerwerk, facturatieverzoeken", where: "Planning & uren → Losse uren & meerwerk", href: "/losse-uren", permission: "losse_uren.bekijken" },
      { what: "Agenda (persoonlijk, team, bedrijf)", where: "Planning & uren → Agenda", href: "/agenda", permission: "planning.bekijken" },
      { what: "Teamplanning en capaciteit", where: "Planning & uren → Teamplanning", href: "/teamplanning", permission: "planning.bekijken" },
      { what: "Uurtarieven, ook per klant", where: "Instellingen → Tarieven", href: "/tarieven", permission: "financien.bekijken" },
    ],
  },
  {
    nr: 8, title: "Tools-omgeving en transfertool", version: "0.12.0", status: "Live", date: "2026",
    items: [
      { what: "Toolsoverzicht met categorieën en favorieten", where: "Menu → Tools → Alle tools", href: "/tools", permission: "tools.bekijken" },
      { what: "Transfertool voor grote bestanden", where: "Tools → Transfer", href: "/tools/transfer", permission: "transfers.bekijken" },
      { what: "Ingetrokken en verlopen transfers verwijderen (en herstellen via de prullenbak)", where: "Tools → Transfer → prullenbakje achter een transfer", href: "/tools/transfer", permission: "transfers.verwijderen" },
      { what: "UTM-generator, SEO-preview, wachtwoordgenerator", where: "Tools", href: "/tools/utm", permission: "tools.bekijken" },
      { what: "Tools beheren (zichtbaarheid per rol en vakgebied)", where: "Instellingen → kaart Tools", href: "/instellingen#tools", permission: "tools.aanmaken" },
    ],
  },
  {
    nr: 9, title: "Diensten, sales en offertes", version: "0.13.0", status: "Live", date: "7 december 2026",
    items: [
      { what: "Salespipeline met aanpasbare fases", where: "Sales → Salespipeline", href: "/sales/pipeline", permission: "sales.bekijken" },
      { what: "Leads en kansen bij bestaande klanten", where: "Sales → Leads & kansen", href: "/sales/leads", permission: "sales.bekijken" },
      { what: "Offertebouwer, PDF, versies, digitale acceptatie door de klant", where: "Sales → Offertes", href: "/sales/offertes", permission: "offertes.bekijken" },
      { what: "Diensten- en productenbibliotheek", where: "Sales → Diensten", href: "/sales/diensten", permission: "diensten.bekijken" },
      { what: "Offertestandaarden (IBAN, geldigheid, voorwaarden)", where: "Instellingen → kaart Offertes en contracten", href: "/instellingen#offertes", permission: "instellingen.bekijken" },
      { what: "Kansen en offertes van een klant", where: "Klantkaart → tabblad Sales" },
    ],
  },
  {
    nr: 10, title: "Contracten en klantonboarding", version: "0.14.0", status: "Live", date: "8 december 2026",
    items: [
      { what: "Contracten: diensten, looptijd, opzeggen, verlengen, inbegrepen uren, meerwerk, documenten", where: "Sales → Contracten", href: "/sales/contracten", permission: "contracten.bekijken" },
      { what: "Contracten die actie nodig hebben (opzeg- of einddatum in zicht)", where: "Sales → Contracten → tabblad Actie nodig", href: "/sales/contracten?status=signaal", permission: "contracten.bekijken" },
      { what: "Nieuw contract", where: "+ Nieuw → Nieuw contract, of de klantkaart", href: "/sales/contracten/nieuw", permission: "contracten.aanmaken" },
      { what: "Automatische taken, facturatieverzoeken en verlengingssignalen", where: "Contractpagina → kaart Automatische acties; taken in Mijn werk; verzoeken in Losse uren & meerwerk" },
      { what: "Klantonboarding met statussen en blokkades", where: "Klanten → Onboarding", href: "/klanten/onboarding", permission: "onboarding.bekijken" },
      { what: "Onboardingtemplates (koppelen aan diensten via Sales → Diensten)", where: "Klanten → Onboarding → Templates", href: "/klanten/onboarding/templates", permission: "instellingen.bewerken" },
      { what: "Intakelink voor de klant (zonder account)", where: "Onboardingpagina → kaart Intakelink voor de klant" },
      { what: "Overdragen naar uitvoering (contract + project + onboarding)", where: "Geaccepteerde offerte → knop Overdragen naar uitvoering", href: "/sales/offertes", permission: "offertes.bekijken" },
      { what: "Contracten en onboarding van een klant", where: "Klantkaart → tabbladen Contracten en Onboarding" },
      { what: "Signaleringstermijn en welkomsttekst intake", where: "Instellingen → kaart Offertes en contracten", href: "/instellingen#offertes", permission: "instellingen.bekijken" },
      { what: "Ontbrekende klantinformatie bij een project", where: "Projectpagina → rode melding bovenaan" },
    ],
  },
  {
    nr: 11, title: "Rapportagebouwer", version: "0.15.0", status: "Live", date: "14 december 2026",
    items: [
      { what: "Alle rapportages met status, deadline en ontbrekende input", where: "Rapportages → Alle rapportages", href: "/rapportages", permission: "rapportages.bekijken" },
      { what: "Nieuwe rapportage vanuit een sjabloon (vorige maand/kwartaal/jaar met één klik)", where: "+ Nieuw → Nieuwe rapportage, of de klantkaart", href: "/rapportages/nieuw", permission: "rapportages.aanmaken" },
      { what: "Bouwer met blokken, live voorbeeld, automatisch opslaan, CSV-import en Workspace-gegevens", where: "Rapportage openen → tabblad Bouwer" },
      { what: "Goedkeuren (vaste versie), heropenen, archiveren en PDF", where: "Rapportagepagina → knoppen bovenaan" },
      { what: "Delen via beveiligde link (met vervaldatum, intrekken, weergaven tellen)", where: "Rapportagepagina → Delen met klant / tabblad Delen" },
      { what: "Alle gedeelde links", where: "Rapportages → Gedeeld", href: "/rapportages/gedeeld", permission: "rapportages.bekijken" },
      { what: "Planning en terugkerende rapportages", where: "Rapportages → Planning", href: "/rapportages/planning", permission: "rapportages.bekijken" },
      { what: "Sjablonen beheren", where: "Rapportages → Sjablonen", href: "/rapportages/sjablonen", permission: "instellingen.bewerken" },
      { what: "Klantlogo voor op het voorblad", where: "Klantkaart → Bedrijfsgegevens → Logo" },
      { what: "Rapportagearchief van een klant", where: "Klantkaart → tabblad Rapportages" },
    ],
  },
  {
    nr: 12, title: "Werkplek Webdesign (12A)", version: "0.16.0", status: "Live", date: "14 december 2026",
    items: [
      { what: "Overzicht van de werkplekken per vakgebied", where: "Werkplekken", href: "/werkplekken", permission: "webdesign.bekijken" },
      { what: "Alle websites met status, voortgang, verantwoordelijke en volgend onderhoud", where: "Werkplekken → Webdesign", href: "/werkplekken/webdesign", permission: "webdesign.bekijken" },
      { what: "Nieuwe website (nieuw project of bestaande website van een klant)", where: "+ Nieuw → Nieuwe website", href: "/werkplekken/webdesign?nieuw=1", permission: "webdesign.aanmaken" },
      { what: "Websitebriefing invullen en definitief maken", where: "Website openen → tabblad Briefing" },
      { what: "Sitemap met status per pagina, voortgang en lijst plakken", where: "Website openen → tabblad Sitemap" },
      { what: "Onderhoud vastleggen met checklist; automatische taak een week vooraf", where: "Website openen → tabblad Onderhoud" },
      { what: "Onderhoudsplanning en checklist beheren", where: "Werkplekken → Webdesign → Onderhoud", href: "/werkplekken/webdesign/onderhoud", permission: "webdesign.bekijken" },
      { what: "Portfolio met schermafbeeldingen", where: "Werkplekken → Webdesign → Portfolio", href: "/werkplekken/webdesign/portfolio", permission: "webdesign.bekijken" },
      { what: "Websites van een klant met link naar de werkplek", where: "Klantkaart → Bedrijfsgegevens → Overige websites" },
    ],
  },
  {
    nr: 12, title: "Hosting & domeinen (12B)", version: "0.17.0", status: "Gebouwd", date: "15 december 2026",
    items: [
      { what: "Inventaris van hosting, domeinen, e-mail en licenties met verlengdatum, SSL en bedragen", where: "Werkplekken → Hosting & domeinen", href: "/werkplekken/hosting", permission: "hosting.bekijken" },
      { what: "Nieuw domein of hostingpakket toevoegen", where: "+ Nieuw → Nieuw domein of hosting", href: "/werkplekken/hosting?nieuw=1", permission: "hosting.aanmaken" },
      { what: "Verlenging vastleggen met facturatieverzoek, opzeggen en SSL-controle", where: "Post openen → Gegevens / SSL en bereikbaarheid" },
      { what: "Verlengingskalender met verlopen posten", where: "Werkplekken → Hosting & domeinen → Verlengingen", href: "/werkplekken/hosting/verlengingen", permission: "hosting.bekijken" },
      { what: "Winstgevendheid per klant (omzet, kosten en marge per maand)", where: "Werkplekken → Hosting & domeinen → Per klant", href: "/werkplekken/hosting/klanten", permission: "financien.bekijken" },
      { what: "Bestaande domeinenlijst importeren (CSV)", where: "Werkplekken → Hosting & domeinen → Importeren", href: "/werkplekken/hosting/importeren", permission: "hosting.aanmaken" },
      { what: "Hosting en domeinen van een klant", where: "Klantkaart → tabblad Hosting & domeinen" },
      { what: "Automatisch: herinnering vooraf, verlengen en dagelijkse domeincontrole", where: "Taken en meldingen van de verantwoordelijke" },
    ],
  },
];
