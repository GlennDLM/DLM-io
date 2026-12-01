# Huisstijl in de Workspace

Bron: *Brandbook – De Leo Media* (9 pagina's) en de website deleomedia.nl. Alle waarden staan centraal in `src/app/globals.css`; componenten gebruiken alleen tokens, nooit losse hex-waarden. Een levend overzicht staat op `/ontwerp` → tabblad **Huisstijl** (alleen in de ontwikkel- en testomgeving).

## Kleuren

| Naam | Hex | Rol in de app |
|---|---|---|
| Cotton | `#F9F7F2` | Pagina-achtergrond (licht) |
| Soft Linen | `#F0EEE8` | Secundaire vlakken, hover, tekst op donker |
| Raspberry | `#871247` | Primaire knoppen, accent, merkbanner |
| Berry Crush | `#AA3365` | Actief menu-item (op Prussian), social & advertising |
| Prussian Blue | `#0E1428` | Tekst, sidebar |
| Dusk Blue | `#384A75` | Web & performance |
| Burnt Peach | `#E26D5A` | Content & branding |

**Donkere modus** gebruikt dezelfde familie: achtergrond en vlakken in Prussian-tinten, tekst in Soft Linen, en Berry Crush opgelicht (`#E2799F`) als accent, zodat het contrast voldoende is.

## Kleurgebruik (brandbook)

**Toegestaan:**
- Prussian op Peach
- Berry op Prussian
- Peach op Raspberry
- Linen op Dusk

**Niet toegestaan:**
- Dusk op Berry
- Raspberry op Prussian
- Prussian op Raspberry
- Raspberry op Dusk

Gevolg in de app: in de sidebar (Prussian) is het actieve item **Berry Crush** en niet Raspberry.

## Vakgebiedkleuren

Deze volgen de indeling van de website:
- **Social & advertising**: Berry. Geldt voor social media, advertising en strategie.
- **Web & performance**: Dusk Blue. Geldt voor webdesign, webshops, SEO/GEO en AI & automation.
- **Content & branding**: Peach. Geldt voor branding, fotografie & video, visual design en drone.

In de code zijn dit de `Badge`-tonen `social`, `web` en `content`.

## Grafieken

Het categorische palet staat in een vaste volgorde en is gevalideerd op kleurenblindheid en contrast, in licht en donker:

| Reeks | Licht | Donker |
|---|---|---|
| 1 | `#3F5DA6` (Dusk Blue, verzadigd) | `#6F8BD0` |
| 2 | `#E26D5A` (Burnt Peach) | `#E26D5A` |
| 3 | `#AA3365` (Berry Crush) | `#B8458A` |

De originele Dusk Blue was te grijs om in grafieken te onderscheiden (chroma te laag) en is daarom alleen voor grafieken iets verzadigd.

## Logo, beeldmerk en patroon

- **Woordmerk** "deleomedia": exacte vectorpaden uit het brandbook.
  - Component: `<Wordmark />`, bestand: `public/brand/wordmark.svg`.
  - Altijd één kleur. Niet vervormen, niet vet maken en niet in een kader plaatsen.
- **Beeldmerk "d":** `<BrandMark />`, bestand: `public/brand/mark.png`.
  - Werkt als masker, dus de kleur is vrij te kiezen binnen de toegestane combinaties.
  - Is ook de basis voor de favicon (Berry op Prussian).
  - Bij de volgende levering graag als vectorbestand (SVG); dat geeft scherpere randen op grote formaten.
- **Patroon** van gekantelde d's: `<BrandPattern />`. Gebruik het alleen als subtiele textuur, zoals in de merkbanner en de 404-pagina.

## Vormen

Het *stijlelement* is een vlak met één grote afgeronde hoek. In de code is dat de utility `rounded-leaf`. Het wordt spaarzaam ingezet: merkbanner, illustratievlakken, lege en geplande pagina's en later de loginpagina. Gewone kaarten houden een kleine radius, volgens de rust-eis in masterplan §2.1.

## Typografie: Lufga

Het brandbook schrijft **Lufga** voor, in Regular, Medium en SemiBold. Lufga is een commercieel lettertype en kan niet vrij worden meegeleverd.

- Is Lufga op een computer geïnstalleerd, dan gebruikt de app het automatisch (via `local()`).
- Is het niet geïnstalleerd, dan valt de app terug op **Outfit**, een vrij en vergelijkbaar geometrisch lettertype.

**Lufga voor iedereen inschakelen:** plaats de webfontbestanden waarvoor een licentie is, bijvoorbeeld `Lufga-Regular.woff2`, `Lufga-Medium.woff2` en `Lufga-SemiBold.woff2`, in `public/fonts/lufga/`. Voeg daarna in de `@font-face`-regels van `globals.css` toe: `url("/fonts/lufga/Lufga-Regular.woff2") format("woff2")`. Controleer vooraf of de licentie webgebruik toestaat.
