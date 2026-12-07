import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { formatCents, formatDateLong } from "@/lib/format";
import { INTERVAL_LABEL, INTERVAL_SUFFIX, formatQty, type Interval } from "@/lib/sales";
import type { QuoteSnapshot } from "@/server/quotes";

const RASPBERRY = rgb(0x87 / 255, 0x12 / 255, 0x47 / 255);
const PRUSSIAN = rgb(0x0e / 255, 0x14 / 255, 0x28 / 255);
const MUTED = rgb(0.42, 0.44, 0.5);
const LINE = rgb(0.88, 0.87, 0.84);
const LINEN = rgb(0xf0 / 255, 0xee / 255, 0xe8 / 255);
const PEACH = rgb(0xe2 / 255, 0x6d / 255, 0x5a / 255);

const A4 = { w: 595.28, h: 841.89 };
const M = 50; // marge

let assets: Promise<{ regular: Uint8Array; bold: Uint8Array; mark: Uint8Array }> | null = null;
const loadAssets = () => (assets ??= (async () => {
  const dir = path.join(process.cwd(), "src/fonts/lufga");
  const [regular, bold, mark] = await Promise.all([
    readFile(path.join(dir, "Lufga-Regular.otf")), readFile(path.join(dir, "Lufga-SemiBold.otf")), readFile(path.join(process.cwd(), "public/brand/mark.png")),
  ]);
  return { regular, bold, mark };
})());

/** Tekst opbreken op woordgrenzen zodat hij binnen `width` past (respecteert harde regeleinden). */
export function wrap(text: string, font: { widthOfTextAtSize(t: string, s: number): number }, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of text.replace(/\r/g, "").split("\n")) {
    if (!para.trim()) { out.push(""); continue; }
    let line = "";
    for (const word of para.split(/\s+/)) {
      const tryLine = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(tryLine, size) <= width) { line = tryLine; continue; }
      if (line) out.push(line);
      // Te lang woord (bijv. een URL): hard afbreken
      let w = word;
      while (font.widthOfTextAtSize(w, size) > width) {
        let i = w.length;
        while (i > 1 && font.widthOfTextAtSize(w.slice(0, i), size) > width) i--;
        out.push(w.slice(0, i));
        w = w.slice(i);
      }
      line = w;
    }
    out.push(line);
  }
  return out;
}

/** Offerte als PDF (A4) in de huisstijl van De Leo Media. */
export async function quotePdf(s: QuoteSnapshot, opts: { draft?: boolean } = {}): Promise<Uint8Array> {
  const { regular, bold, mark } = await loadAssets();
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`Offerte ${s.code} – ${s.title}`);
  doc.setAuthor(s.from.name);
  doc.setCreator("De Leo Media Workspace");
  doc.setLanguage("nl-NL");
  const font = await doc.embedFont(regular, { subset: false });
  const fontB = await doc.embedFont(bold, { subset: false });
  const markImg = await doc.embedPng(mark);

  let page: PDFPage = doc.addPage([A4.w, A4.h]);
  let y = A4.h - M;
  const pages: PDFPage[] = [page];
  const W = A4.w - 2 * M;

  const text = (t: string, x: number, yy: number, o: { size?: number; f?: PDFFont; color?: ReturnType<typeof rgb>; align?: "left" | "right" } = {}) => {
    const size = o.size ?? 9.5, f = o.f ?? font;
    const xx = o.align === "right" ? x - f.widthOfTextAtSize(t, size) : x;
    page.drawText(t, { x: xx, y: yy, size, font: f, color: o.color ?? PRUSSIAN });
  };
  const newPage = () => {
    page = doc.addPage([A4.w, A4.h]);
    pages.push(page);
    y = A4.h - M;
    text(`Offerte ${s.code} · ${s.title}`, M, y, { size: 8.5, color: MUTED });
    y -= 24;
  };
  const ensure = (h: number) => { if (y - h < M + 40) newPage(); };
  const paragraph = (t: string, o: { size?: number; f?: PDFFont; color?: ReturnType<typeof rgb>; width?: number; x?: number; gap?: number } = {}) => {
    const size = o.size ?? 9.5, lh = size * 1.45;
    for (const l of wrap(t, o.f ?? font, size, o.width ?? W)) {
      ensure(lh);
      if (l) text(l, o.x ?? M, y, { size, f: o.f, color: o.color });
      y -= lh;
    }
    y -= o.gap ?? 0;
  };

  // ── Kop: merkblok, titel, nummer
  page.drawRectangle({ x: 0, y: A4.h - 118, width: A4.w, height: 118, color: RASPBERRY });
  page.drawRectangle({ x: M, y: A4.h - 86, width: 40, height: 40, color: PEACH });
  page.drawImage(markImg, { x: M + 7, y: A4.h - 79, width: 26, height: 26 });
  text(s.from.name, M + 52, A4.h - 62, { size: 15, f: fontB, color: LINEN });
  text("Offerte", A4.w - M, A4.h - 58, { size: 20, f: fontB, color: LINEN, align: "right" });
  text(`${s.code}${s.version > 1 ? ` · versie ${s.version}` : ""}`, A4.w - M, A4.h - 76, { size: 10, color: LINEN, align: "right" });
  if (opts.draft) text("CONCEPT – nog niet verstuurd", A4.w - M, A4.h - 96, { size: 9, f: fontB, color: PEACH, align: "right" });
  y = A4.h - 150;

  // ── Aan / van / gegevens
  const col2 = M + W / 2 + 10;
  const block = (x: number, title: string, rows: (string | null | undefined)[]) => {
    let yy = y;
    text(title, x, yy, { size: 8, f: fontB, color: RASPBERRY });
    yy -= 14;
    for (const r of rows.filter(Boolean) as string[]) { text(r, x, yy); yy -= 13; }
    return yy;
  };
  const y1 = block(M, "AAN", [s.to.company, s.to.contactName ? `t.a.v. ${s.to.contactName}` : null, s.to.address, s.to.city, s.to.kvk ? `KvK ${s.to.kvk}` : null]);
  const y2 = block(col2, "GEGEVENS", [
    `Datum: ${formatDateLong(s.accepted ? s.date : s.date)}`, `Geldig tot en met: ${formatDateLong(s.validUntil)}`,
    `Betaaltermijn: ${s.paymentTermDays} dagen`, s.owner ? `Contact: ${s.owner.name}` : null, s.owner?.email ?? null,
  ]);
  y = Math.min(y1, y2) - 14;

  text(s.title, M, y, { size: 15, f: fontB });
  y -= 22;
  if (s.intro) paragraph(s.intro, { gap: 8 });

  // ── Regels
  const cols = { qty: M + W * 0.6, price: M + W * 0.76, total: M + W };
  const header = () => {
    ensure(30);
    page.drawRectangle({ x: M, y: y - 6, width: W, height: 20, color: LINEN });
    text("Omschrijving", M + 6, y, { size: 8.5, f: fontB });
    text("Aantal", cols.qty, y, { size: 8.5, f: fontB, align: "right" });
    text("Prijs", cols.price, y, { size: 8.5, f: fontB, align: "right" });
    text("Totaal", cols.total - 6, y, { size: 8.5, f: fontB, align: "right" });
    y -= 22;
  };
  const row = (l: QuoteSnapshot["lines"][number]) => {
    const desc = wrap(l.description, fontB, 9.5, W * 0.5);
    const det = l.details ? wrap(l.details, font, 8.5, W * 0.5) : [];
    const extra = [l.discountPercent ? `Korting ${l.discountPercent}%` : null, l.unitPriceCents !== l.listPriceCents ? "Staffelprijs" : null].filter(Boolean).join(" · ");
    const h = desc.length * 13 + det.length * 11.5 + (extra ? 11.5 : 0) + 8;
    ensure(h);
    const top = y;
    desc.forEach((d, i) => text(d, M + 6, top - i * 13, { f: fontB }));
    let yy = top - desc.length * 13;
    det.forEach((d) => { text(d, M + 6, yy, { size: 8.5, color: MUTED }); yy -= 11.5; });
    if (extra) { text(extra, M + 6, yy, { size: 8.5, color: RASPBERRY }); }
    text(`${formatQty(l.quantity)} ${l.unit}`, cols.qty, top, { align: "right" });
    text(formatCents(l.unitPriceCents), cols.price, top, { align: "right" });
    text(`${formatCents(l.totalCents)}${INTERVAL_SUFFIX[l.interval]}`, cols.total - 6, top, { f: fontB, align: "right" });
    y = top - h;
    page.drawLine({ start: { x: M, y: y + 4 }, end: { x: M + W, y: y + 4 }, thickness: 0.5, color: LINE });
    y -= 6;
  };

  const included = s.lines.filter((l) => !l.optional || l.selected);
  const options = s.lines.filter((l) => l.optional && !l.selected);
  header();
  for (const l of included) row(l);
  if (options.length) {
    y -= 6; ensure(40);
    text(s.accepted ? "Niet gekozen opties" : "Optioneel (niet in het totaal)", M, y, { size: 10, f: fontB, color: RASPBERRY });
    y -= 18;
    for (const l of options) row(l);
  }

  // ── Totalen per betaalfrequentie
  y -= 8;
  for (const k of ["ONCE", "MONTHLY", "QUARTERLY", "YEARLY"] as Interval[]) {
    const t = s.totals[k];
    if (!t.subtotal) continue;
    ensure(70);
    const x1 = M + W * 0.5;
    text(INTERVAL_LABEL[k], x1, y, { f: fontB, color: RASPBERRY });
    y -= 15;
    text("Subtotaal excl. btw", x1, y); text(formatCents(t.subtotal), M + W - 6, y, { align: "right" }); y -= 13;
    for (const [rate, base] of Object.entries(t.vatByRate)) {
      if (!base) continue;
      text(`Btw ${rate}%`, x1, y, { color: MUTED }); text(formatCents(Math.round((base * Number(rate)) / 100)), M + W - 6, y, { align: "right", color: MUTED }); y -= 13;
    }
    page.drawLine({ start: { x: x1, y: y + 9 }, end: { x: M + W, y: y + 9 }, thickness: 0.5, color: LINE });
    text("Totaal incl. btw", x1, y - 2, { f: fontB }); text(formatCents(t.total), M + W - 6, y - 2, { f: fontB, align: "right" });
    y -= 24;
  }

  // ── Akkoord
  ensure(80);
  y -= 6;
  if (s.accepted) {
    page.drawRectangle({ x: M, y: y - 44, width: W, height: 56, color: LINEN });
    text("Digitaal geaccepteerd", M + 12, y - 6, { f: fontB, color: RASPBERRY });
    text(`Door ${s.accepted.name}${s.accepted.role ? `, ${s.accepted.role}` : ""}`, M + 12, y - 22);
    text(`Op ${new Intl.DateTimeFormat("nl-NL", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Amsterdam" }).format(new Date(s.accepted.at))}`, M + 12, y - 36, { color: MUTED });
    y -= 70;
  } else {
    paragraph("Akkoord? Accepteer deze offerte digitaal via de link die je per e-mail hebt ontvangen.", { color: MUTED, gap: 6 });
  }

  // ── Voorwaarden
  if (s.terms) {
    ensure(40);
    y -= 6;
    text("Voorwaarden", M, y, { size: 11, f: fontB });
    y -= 18;
    paragraph(s.terms, { size: 8.5, color: PRUSSIAN });
  }

  // ── Voettekst op elke pagina
  const foot = [s.from.legalName ?? s.from.name, [s.from.address, s.from.city].filter(Boolean).join(" "), s.from.email, s.from.phone, s.from.website].filter(Boolean).join(" · ");
  const foot2 = [s.from.kvk ? `KvK ${s.from.kvk}` : null, s.from.vat ? `Btw ${s.from.vat}` : null, s.from.iban ? `IBAN ${s.from.iban}` : null].filter(Boolean).join(" · ");
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: M, y: 46 }, end: { x: A4.w - M, y: 46 }, thickness: 0.5, color: LINE });
    p.drawText(foot.slice(0, 140), { x: M, y: 33, size: 7.5, font, color: MUTED });
    if (foot2) p.drawText(foot2, { x: M, y: 22, size: 7.5, font, color: MUTED });
    const pn = `Pagina ${i + 1} van ${pages.length}`;
    p.drawText(pn, { x: A4.w - M - font.widthOfTextAtSize(pn, 7.5), y: 22, size: 7.5, font, color: MUTED });
  });

  return doc.save();
}
