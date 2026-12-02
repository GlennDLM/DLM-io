# Fase 3 – Medewerkers en persoonlijke dashboards

**Masterplan:** v2 §3 (bedrijfsstructuur), §5 (medewerkersbeheer), §6 (persoonlijke dashboards), §36 fase 3.
**Status:** gebouwd en getest. Wacht op akkoord.

## 1. Inventarisatie
- Na fase 2 waren er accounts met rollen, maar nog geen profielen.
- Er waren geen afdelingen, vakgebieden of werkuren.
- Het dashboard was voor iedereen gelijk.
- Voorkeuren stonden nog in de browser.

## 2. Gebouwd

### Medewerkers
- **Profielvelden:** voornaam en achternaam (apart), zakelijk e-mailadres, telefoon, profielfoto, functie, afdeling, vakgebieden (meerdere), begeleider (bijv. voor stagiairs), contracturen per week, werkdagen, start- en einddatum, basisrol en aanvullende rollen.
- **Functie en rol zijn los van elkaar.** De rol bepaalt de rechten.
- **Voorbereide profielen:** een nieuwe status. Zo'n profiel kan nog niet inloggen; een e-mailadres is dan nog niet verplicht. Het account wordt pas actief na een uitnodiging (masterplan §36).
- **Huidige medewerkers voorbereiden:** één knop op Team zet de negen medewerkers uit masterplan §3 klaar, met functie, afdeling, vakgebieden, rollen. Wie al bestaat (zelfde naam) of een rol heeft die je niet mag toekennen, wordt overgeslagen. Je kunt de knop veilig vaker gebruiken.
- **Einddatum:** na deze dag is inloggen automatisch niet meer mogelijk (bijvoorbeeld bij het einde van een stage). Werk en historie blijven bewaard.

### Team
- **Overzicht van collega's:** zoeken, filteren op afdeling, kaarten met foto, functie, afdeling en vakgebieden in de vaste dienstkleur, plus links om te mailen of te bellen.
- **Wie ziet wat:**
  - collega's zien alleen actieve profielen;
  - beheerders zien ook voorbereide, uitgenodigde en inactieve profielen, met status.
- **Profielpagina:** contact en organisatie, met begeleider en wie iemand begeleidt. Werk en account (uren, werkdagen, data, rollen, laatste login) zie je alleen bij jezelf of met beheerrechten.
- **Medewerker toevoegen:** voorbereid, of direct uitnodigen. Bewerken gaat in een zijpaneel en gebruikt dezelfde regels als fase 2: alleen een super admin beheert super admins, de laatste super admin is beschermd, en niemand kent rechten toe die hoger zijn dan de eigen rechten.
- **Uitnodigen vanaf het profiel.** Zonder e-mailadres staat de knop uit, met uitleg.

### Profielfoto's
- **Bewerken in de browser:** de foto wordt vierkant bijgesneden en verkleind tot 256×256 WebP (enkele KB).
- **Controle en opslag:** de server controleert of het een WebP-bestand is en houdt een maximum van 200 KB aan. De foto staat in de database, dus er is geen extra opslagdienst nodig.
- **Wie past aan:** je eigen foto via Mijn account. Beheerders kunnen foto's van anderen aanpassen via het profiel.
- **Afscherming:** foto's zijn alleen voor ingelogde gebruikers (`/api/avatar/…`; zonder sessie volgt een 401).

### Organisatie (Instellingen → Organisatie)
- **Afdelingen** zijn toe te voegen, te bewerken en te verwijderen. Medewerkers van een verwijderde afdeling houden hun profiel en hebben daarna geen afdeling.
- **Vakgebieden:** de 15 uit masterplan §3.1 staan klaar. Een vakgebied koppel je aan een dienst, waardoor het automatisch de vaste dienstkleur krijgt. Een vakgebied dat nog aan iemand gekoppeld is, kun je niet verwijderen.

### Persoonlijk dashboard
- **Begroeting:** met je voornaam, functie en afdeling.
- **Widgets met echte gegevens:**

| Widget | Wat het toont | Voor wie |
|---|---|---|
| Mijn profiel | wat er aan je profiel ontbreekt | iedereen |
| Mijn team | afdelingsgenoten en eventueel je begeleider | iedereen |
| Persoonlijke notities | eigen notities, automatisch opgeslagen, alleen zichtbaar voor jou | iedereen |
| Beveiliging | 2FA-status en ingelogde apparaten | iedereen |
| Mijn recente activiteit | je eigen wijzigingen | iedereen |
| Nieuwe collega's | wie de afgelopen 30 dagen is begonnen | iedereen |
| Tools | snelle links | iedereen met toolrechten |
| Teamoverzicht | accountstatus, zonder 2FA, toegang die binnen 30 dagen afloopt | beheerders |
| Ontwikkelroadmap | voortgang van het masterplan | met instellingenrechten |

- **Aanpassen:** via "Dashboard aanpassen" verplaats je widgets (met knoppen, dus ook met toetsenbord en op mobiel), verberg je ze en zet je ze terug. "Standaardindeling" herstelt de beginsituatie. De standaardindeling verschilt voor beheerders en medewerkers.
- **Nog niet:** widgets voor modules die nog niet bestaan (omzet, taken, agenda) zijn bewust weggelaten.

### Persoonlijke voorkeuren in de database
- Thema, kleurindeling, geplande onderdelen, sidebar en dashboardindeling worden per gebruiker opgeslagen en komen op elk apparaat terug.
- Thema en kleurindeling staan ook in een cookie, zodat de server de juiste kleuren direct meestuurt (geen flits).
- Opslaan gebeurt direct en in volgorde, met `fetch` en `keepalive`, zodat een wijziging vlak voor het wegnavigeren niet verloren gaat.

## 3. Gevonden en opgelost tijdens het testen
- **Zod 4 en standaardwaarden:** Zod 4 vult standaardwaarden ook in bij een gedeeltelijke wijziging. Daardoor zette een wijziging van één voorkeur de andere terug, bijvoorbeeld het thema naar "systeem". Er is nu een apart wijzigingsschema, met een unit-test.
- **Statuslabels op profielen:** die ontbraken, omdat een servercomponent de labels uit een clientbestand probeerde te lezen. Ze staan nu in een gedeeld bestand.
- **Routepoort en API:** de routepoort stuurde `/api/…` naar de 404-pagina. API-routes doen nu zelf hun inlogcontrole.
- **Namen bij setup:** de eerste installatie sloeg voor- en achternaam niet apart op. Dat gebeurt nu wel.

## 4. Database
Migratie `medewerkers_organisatie`:
- **Gebruikers:** `email` mag leeg zijn (voor voorbereide profielen). Nieuwe kolommen: `first_name`, `last_name`, `phone`, `avatar`, `avatar_updated_at`, `department_id`, `manager_id`, `supervisor_id`, `weekly_minutes`, `work_days`, `preferences` en `personal_notes`.
- **Bestaande namen** zijn automatisch gesplitst in voor- en achternaam.
- **Nieuwe tabellen:** `departments`, `disciplines` en `user_disciplines`.
- **Status:** de enum `UserStatus` heeft de nieuwe waarde `PREPARED`.
- **Seed:** zet vakgebieden en (als er nog geen zijn) afdelingen klaar, zonder iets te overschrijven.

## 5. Tests
- `npm test`: **18 unit-tests geslaagd**, waaronder de nieuwe test voor het wijzigingsschema.
- `tests/e2e/auth.mjs` (fase 2, aangepast: uitnodigen via Team): **15/15**.
- `tests/e2e/team.mjs` (nieuw, fase 3): **9/9**:
  - medewerkers voorbereiden;
  - filteren op afdeling;
  - profiel met afdeling en status, zonder leidinggevende;
  - uitnodigen vereist een e-mailadres;
  - bewerken met validatie, uren, werkdagen en contact;
  - uitnodigen;
  - profielfoto (WebP, alleen ingelogd);
  - vakgebied beheren, en een gekoppeld vakgebied blijft beschermd;
  - dashboard verbergen en verplaatsen, met notities en indeling die terugkomen in een nieuwe browser;
  - thema en kleurindeling op een nieuw apparaat;
  - mobiel zonder horizontale scroll.
- `tests/e2e/smoke.mjs` (fase 1): **15/15**.
- **Twee volledige rondes** van alle drie de suites, achter elkaar op een lege database: allemaal geslaagd.

## 6. Beperkingen en openstaande punten
1. **Vakgebied-specifieke dashboards** (omzet voor Serena, losse uren voor Arshed, campagnes voor Dean) komen met de modules waar de gegevens vandaan komen: fases 7, 12 en 15.
2. **Profielfoto's in de database** zijn prima voor ~20 medewerkers. Voor grote bestanden (fase 13) komt externe opslag.
3. **Notificatievoorkeuren** komen met de meldingen in fase 5.
4. **Verlof en beschikbaarheid** (masterplan §28) horen bij fase 7 en 16. Contracturen en werkdagen zijn al vastgelegd als basis voor de capaciteit.

## 7. Livegang
1. Voeg de branch `fase-3-medewerkers` samen met `main`. De migratie draait automatisch.
2. **Controleer je eigen naam** onder Team. "Huidige medewerkers voorbereiden" slaat iedereen over wiens naam exact overeenkomt (bijvoorbeeld "Glenn Mulder"). Wijkt je naam af, pas hem dan eerst aan via Mijn account, anders ontstaat een dubbel profiel.
3. Klik op Team op **Huidige medewerkers voorbereiden**, vul per medewerker het e-mailadres aan en klik op **Uitnodigen**.

## Aanpassing: geen leidinggevenden

De Leo Media werkt zonder hiërarchie: niemand is iemands leidinggevende. Het veld "leidinggevende" (en "rapporteert aan") is daarom verwijderd. Migratie `geen_leidinggevenden` verwijdert de kolom `manager_id`; die stond nog niet in productie, er gaan dus geen echte gegevens verloren. De **begeleider** blijft bestaan (bijv. voor stagiairs). Wie meer mag bepalen, regel je via **rollen en rechten**, niet via een organisatieboom.
