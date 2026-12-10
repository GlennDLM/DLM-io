import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { db } from "@/lib/db";
import { formatDateLong, formatMinutes } from "@/lib/format";
import { delta, formatValue, goalPercent, type Block } from "@/lib/reports";
import { wrap } from "@/lib/text-wrap";
import type { ReportContent } from "@/server/reports";
import { readObject } from "@/server/storage";

const RASPBERRY = rgb(0x87 / 255, 0x12 / 255, 0x47 / 255);
const PRUSSIAN = rgb(0x0e / 255, 0x14 / 255, 0x28 / 255);
const MUTED = rgb(0.42, 0.44, 0.5);
const LINE = rgb(0.88, 0.87, 0.84);
const LINEN = rgb(0xf0 / 255, 0xee / 255, 0xe8 / 255);
const PEACH = rgb(0xe2 / 255, 0x6d / 255, 0x5a / 255);
const GREEN = rgb(0.13, 0.5, 0.32);
const RED = rgb(0.72, 0.18, 0.2);
const SERIES = [rgb(0x3f / 255, 0x5d / 255, 0xa6 / 255), rgb(0xe2 / 255, 0x6d / 255, 0x5a / 255), rgb(0xaa / 255, 0x33 / 255, 0x65 / 255)];

const A4 = { w: 595.28, h: 841.89 };
const M = 50;
type Color = ReturnType<typeof rgb>;

let assets: Promise<{ regular: Uint8Array; bold: Uint8Array; mark: Uint8Array }> | null = null;
const loadAssets = () => (assets ??= (async () => {
  const dir = path.join(process.cwd(), "src/fonts/lufga");
  const [regular, bold, mark] = await Promise.all([
    readFile(path.join(dir, "Lufga-Regular.otf")), readFile(path.join(dir, "Lufga-SemiBold.otf")), readFile(path.join(process.cwd(), "public/brand/mark.png")),
  ]);
  return { regular, bold, mark };
})());

/**
 * Rapportage als PDF (A4) in de huisstijl van De Leo Media.
 * Bevat alleen wat in de goedgekeurde versie (of het voorbeeld) staat; ontbrekende cijfers heten "Geen gegevens".
 * Op het voorblad staan het De Leo Media-logo en, als het is ingesteld, het klantlogo.
 */
export async function reportPdf(c: ReportContent, reportId: string, opts: { draft?: boolean } = {}): Promise<Uint8Array> {
  const { regular, bold, mark } = await loadAssets();
  const company = await db.companySettings.findUnique({ where: { id: "default" } });
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`${c.title} – ${c.client.name}`);
  doc.setAuthor(company?.companyName ?? "De Leo Media");
  doc.setCreator("De Leo Media Workspace");
  doc.setLanguage("nl-NL");
  const font = await doc.embedFont(regular, { subset: false });
  const fontB = await doc.embedFont(bold, { subset: false });
  const markImg = await doc.embedPng(mark);
  const client = await db.client.findUnique({ where: { id: c.client.id }, select: { logo: true } });
  let clientLogo: PDFImage | null = null;
  if (client?.logo) { try { clientLogo = await doc.embedPng(new Uint8Array(client.logo)); } catch { /* geen geldige PNG */ } }

  // Afbeeldingen vooraf ophalen (alleen PNG/JPG van deze rapportage)
  const images = new Map<string, PDFImage>();
  const fileIds = c.blocks.flatMap((b) => (b.type === "image" && b.data.fileId ? [b.data.fileId] : []));
  if (fileIds.length) {
    const files = await db.storedFile.findMany({ where: { id: { in: fileIds }, reportId, uploadedAt: { not: null } } });
    for (const f of files) {
      const bytes = await readObject(f.storageKey);
      if (!bytes) continue;
      try { images.set(f.id, f.contentType === "image/png" ? await doc.embedPng(bytes) : await doc.embedJpg(bytes)); } catch { /* onleesbaar bestand: overslaan */ }
    }
  }

  const W = A4.w - 2 * M;
  const pages: PDFPage[] = [];
  let page!: PDFPage;
  let y = 0;
  const text = (t: string, x: number, yy: number, o: { size?: number; f?: PDFFont; color?: Color; align?: "left" | "right" | "center" } = {}) => {
    const size = o.size ?? 9.5, f = o.f ?? font;
    const w = f.widthOfTextAtSize(t, size);
    const xx = o.align === "right" ? x - w : o.align === "center" ? x - w / 2 : x;
    page.drawText(t, { x: xx, y: yy, size, font: f, color: o.color ?? PRUSSIAN });
  };
  const fit = (t: string, f: PDFFont, size: number, max: number) => {
    if (f.widthOfTextAtSize(t, size) <= max) return t;
    let s = t;
    while (s.length > 1 && f.widthOfTextAtSize(`${s}…`, size) > max) s = s.slice(0, -1);
    return `${s}…`;
  };
  const newPage = () => {
    page = doc.addPage([A4.w, A4.h]);
    pages.push(page);
    y = A4.h - M;
    text(fit(`${c.title} · ${c.client.name} · ${c.period.label}`, font, 8.5, W), M, y, { size: 8.5, color: MUTED });
    y -= 26;
  };
  const ensure = (h: number) => { if (y - h < M + 30) newPage(); };
  const paragraph = (t: string, o: { size?: number; f?: PDFFont; color?: Color; width?: number; x?: number } = {}) => {
    const size = o.size ?? 10, lh = size * 1.5;
    for (const l of wrap(t, o.f ?? font, size, o.width ?? W)) {
      ensure(lh);
      if (l) text(l, o.x ?? M, y, { size, f: o.f, color: o.color });
      y -= lh;
    }
  };
  const blockTitle = (t: string) => {
    if (!t) return;
    ensure(48);
    text(t, M, y, { size: 13, f: fontB });
    y -= 20;
  };
  const sourceLine = (b: Block) => {
    if (!b.source?.label) return;
    const parts = [`Bron: ${b.source.label}`, b.source.period ? `Periode: ${b.source.period}` : null, b.source.fetchedAt ? `Bijgewerkt: ${formatDateLong(b.source.fetchedAt)}` : null].filter(Boolean).join(" · ");
    paragraph(parts, { size: 7.5, color: MUTED });
  };

  // ── Voorblad
  page = doc.addPage([A4.w, A4.h]);
  pages.push(page);
  page.drawRectangle({ x: 0, y: 0, width: A4.w, height: A4.h, color: RASPBERRY });
  page.drawRectangle({ x: M, y: A4.h - M - 48, width: 48, height: 48, color: PEACH });
  page.drawImage(markImg, { x: M + 8, y: A4.h - M - 40, width: 32, height: 32 });
  text(company?.companyName ?? "De Leo Media", M + 62, A4.h - M - 30, { size: 14, f: fontB, color: LINEN });
  if (clientLogo) {
    const bw = 150, bh = 80, pad = 12;
    page.drawRectangle({ x: A4.w - M - bw, y: A4.h - M - bh, width: bw, height: bh, color: rgb(1, 1, 1) });
    const sc = Math.min((bw - 2 * pad) / clientLogo.width, (bh - 2 * pad) / clientLogo.height);
    const w = clientLogo.width * sc, h = clientLogo.height * sc;
    page.drawImage(clientLogo, { x: A4.w - M - bw + (bw - w) / 2, y: A4.h - M - bh + (bh - h) / 2, width: w, height: h });
  }
  const cover = c.blocks.find((b) => b.type === "cover");
  let cy = A4.h * 0.55;
  text(c.typeLabel.toUpperCase(), M, cy + 40, { size: 9, f: fontB, color: PEACH });
  for (const l of wrap(c.title, fontB, 30, W)) { text(l, M, cy, { size: 30, f: fontB, color: LINEN }); cy -= 38; }
  text(c.client.name, M, cy - 4, { size: 16, color: LINEN });
  text(c.period.label, M, cy - 26, { size: 12, color: LINEN });
  if (cover?.type === "cover" && cover.data.subtitle) {
    let sy = cy - 60;
    for (const l of wrap(cover.data.subtitle, font, 11, W)) { text(l, M, sy, { size: 11, color: LINEN }); sy -= 16; }
  }
  text(`${c.code}${c.version ? ` · versie ${c.version}` : ""}${c.approvedAt ? ` · goedgekeurd ${formatDateLong(c.approvedAt)}` : ""}`, M, M, { size: 8.5, color: LINEN });
  if (opts.draft) text("VOORBEELD – nog niet goedgekeurd", A4.w - M, M, { size: 8.5, f: fontB, color: PEACH, align: "right" });

  newPage();

  for (const b of c.blocks) {
    if (b.type === "cover") continue;
    switch (b.type) {
      case "heading": {
        ensure(60);
        y -= 6;
        page.drawRectangle({ x: M, y: y - 4, width: 4, height: 20, color: RASPBERRY });
        text(b.title, M + 12, y, { size: 16, f: fontB, color: RASPBERRY });
        y -= 30;
        break;
      }
      case "text": {
        blockTitle(b.title);
        paragraph(b.data.text.trim() || "Nog geen tekst.", { color: b.data.text.trim() ? PRUSSIAN : MUTED });
        break;
      }
      case "list": {
        blockTitle(b.title);
        const items = b.data.items.filter((i) => i.trim());
        if (!items.length) paragraph("Geen punten.", { color: MUTED });
        for (const it of items) {
          const lines = wrap(it, font, 10, W - 16);
          ensure(lines.length * 15);
          page.drawCircle({ x: M + 4, y: y + 3.5, size: 2, color: RASPBERRY });
          lines.forEach((l, i) => text(l, M + 14, y - i * 15, { size: 10 }));
          y -= lines.length * 15 + 3;
        }
        break;
      }
      case "kpis": {
        blockTitle(b.title);
        const per = b.data.items.length >= 3 ? 3 : Math.max(1, b.data.items.length);
        const gap = 10, cw = (W - gap * (per - 1)) / per, ch = 70;
        for (let i = 0; i < b.data.items.length; i += per) {
          ensure(ch + 10);
          b.data.items.slice(i, i + per).forEach((k, j) => {
            const x = M + j * (cw + gap);
            page.drawRectangle({ x, y: y - ch + 12, width: cw, height: ch, color: LINEN });
            text(fit(k.label, font, 8.5, cw - 20), x + 10, y - 4, { size: 8.5, color: MUTED });
            text(fit(formatValue(k.value, k.unit), fontB, k.value == null ? 11 : 17, cw - 20), x + 10, y - 26, { size: k.value == null ? 11 : 17, f: fontB, color: k.value == null ? MUTED : PRUSSIAN });
            const d = delta(k.value, k.previous, k.unit);
            if (d) text(`${d.text} t.o.v. vorige periode`, x + 10, y - 42, { size: 7.5, color: d.dir === "up" ? GREEN : d.dir === "down" ? RED : MUTED });
            if (k.target != null) text(fit(`Doel: ${formatValue(k.target, k.unit)}`, font, 7.5, cw - 20), x + 10, y - 53, { size: 7.5, color: MUTED });
          });
          y -= ch + 10;
        }
        if (!b.data.items.length) paragraph("Geen kerncijfers.", { color: MUTED });
        break;
      }
      case "line": case "bar": {
        blockTitle(b.title);
        const { labels, series, unit } = b.data;
        const vals = series.flatMap((s) => s.values.filter((v): v is number => v != null));
        if (!labels.length || !vals.length) { paragraph("Geen gegevens.", { color: MUTED }); break; }
        const ch = 170;
        ensure(ch + 40);
        const top = y, bottom = y - ch, left = M + 44, right = M + W;
        const min = Math.min(0, ...vals), maxRaw = Math.max(...vals);
        const max = maxRaw === min ? min + 1 : maxRaw + (maxRaw - min) * 0.08;
        const sy = (v: number) => bottom + ((v - min) / (max - min)) * ch;
        for (let g = 0; g <= 4; g++) {
          const v = min + ((max - min) * g) / 4, yy = sy(v);
          page.drawLine({ start: { x: left, y: yy }, end: { x: right, y: yy }, thickness: 0.4, color: LINE });
          text(fit(formatValue(Math.round(v * 100) / 100, unit), font, 7, 40), left - 4, yy - 2.5, { size: 7, color: MUTED, align: "right" });
        }
        const n = labels.length, step = (right - left) / n;
        const every = Math.ceil(n / 12);
        labels.forEach((l, i) => { if (i % every === 0) text(fit(l, font, 7, step * every - 2), left + step * i + step / 2, bottom - 12, { size: 7, color: MUTED, align: "center" }); });
        if (b.type === "bar") {
          const bw = Math.min(16, (step * 0.7) / series.length);
          series.forEach((s, si) => s.values.forEach((v, i) => {
            if (v == null) return;
            const x = left + step * i + step / 2 - (bw * series.length) / 2 + si * bw;
            page.drawRectangle({ x, y: Math.min(sy(0), sy(v)), width: bw - 1, height: Math.abs(sy(v) - sy(0)), color: SERIES[si] });
          }));
        } else {
          series.forEach((s, si) => {
            let prev: { x: number; y: number } | null = null;
            s.values.forEach((v, i) => {
              if (v == null) { prev = null; return; }
              const pt = { x: left + step * i + step / 2, y: sy(v) };
              if (prev) page.drawLine({ start: prev, end: pt, thickness: 2, color: SERIES[si] });
              page.drawCircle({ x: pt.x, y: pt.y, size: 2, color: SERIES[si] });
              prev = pt;
            });
          });
        }
        y = bottom - 26;
        if (series.length > 1 || series[0]?.label) {
          let lx = left;
          series.forEach((s, si) => {
            page.drawRectangle({ x: lx, y: y + 1, width: 10, height: 3, color: SERIES[si] });
            text(s.label, lx + 14, y, { size: 8, color: MUTED });
            lx += 24 + font.widthOfTextAtSize(s.label, 8);
          });
          y -= 16;
        }
        void top;
        break;
      }
      case "table": {
        blockTitle(b.title);
        const cols = b.data.columns.length || Math.max(0, ...b.data.rows.map((r) => r.length));
        if (!cols || !b.data.rows.length) { paragraph("Geen gegevens.", { color: MUTED }); break; }
        const cw = W / cols;
        const head = () => {
          ensure(40);
          page.drawRectangle({ x: M, y: y - 6, width: W, height: 20, color: LINEN });
          for (let i = 0; i < cols; i++) text(fit(b.data.columns[i] ?? "", fontB, 8.5, cw - 8), M + i * cw + 4, y, { size: 8.5, f: fontB });
          y -= 20;
        };
        head();
        for (const r of b.data.rows) {
          if (y - 16 < M + 30) { newPage(); head(); }
          for (let i = 0; i < cols; i++) text(fit(r[i] ?? "", font, 8.5, cw - 8), M + i * cw + 4, y, { size: 8.5 });
          page.drawLine({ start: { x: M, y: y - 5 }, end: { x: M + W, y: y - 5 }, thickness: 0.4, color: LINE });
          y -= 16;
        }
        y -= 4;
        break;
      }
      case "goal": {
        blockTitle(b.title);
        ensure(50);
        const pct = goalPercent(b.data.current, b.data.target);
        if (b.data.label) { text(fit(b.data.label, font, 10, W), M, y, { size: 10 }); y -= 16; }
        page.drawRectangle({ x: M, y: y - 4, width: W, height: 10, color: LINEN });
        if (pct != null) page.drawRectangle({ x: M, y: y - 4, width: (W * pct) / 100, height: 10, color: RASPBERRY });
        y -= 20;
        text(pct == null ? "Geen gegevens" : `${formatValue(b.data.current, b.data.unit)} van ${formatValue(b.data.target, b.data.unit)} (${Math.round(pct)}%)`, M, y, { size: 9, color: pct == null ? MUTED : PRUSSIAN });
        y -= 18;
        break;
      }
      case "image": {
        blockTitle(b.title);
        const img = b.data.fileId ? images.get(b.data.fileId) : undefined;
        if (!img) { paragraph("Afbeelding niet beschikbaar.", { color: MUTED }); break; }
        const maxH = 360;
        const scale = Math.min(W / img.width, maxH / img.height, 1.5);
        const w = img.width * scale, h = img.height * scale;
        ensure(h + 20);
        page.drawImage(img, { x: M, y: y - h + 8, width: w, height: h });
        if (b.data.screenshot) page.drawRectangle({ x: M, y: y - h + 8, width: w, height: h, borderColor: LINE, borderWidth: 0.8 });
        y -= h + 6;
        if (b.data.caption) paragraph(b.data.caption, { size: 8.5, color: MUTED });
        break;
      }
      case "work": {
        blockTitle(b.title);
        if (b.data.note.trim()) paragraph(b.data.note);
        if (b.data.hours.length) {
          y -= 4;
          ensure(30);
          text("Uren per soort werk", M, y, { size: 9.5, f: fontB });
          y -= 15;
          for (const h of b.data.hours) {
            ensure(14);
            text(fit(h.label, font, 9, W * 0.7), M, y, { size: 9 });
            text(formatMinutes(h.minutes), M + W, y, { size: 9, align: "right" });
            y -= 14;
          }
          const tot = b.data.hours.reduce((s, h) => s + h.minutes, 0);
          page.drawLine({ start: { x: M, y: y + 9 }, end: { x: M + W, y: y + 9 }, thickness: 0.5, color: LINE });
          text("Totaal", M, y - 2, { size: 9, f: fontB }); text(formatMinutes(tot), M + W, y - 2, { size: 9, f: fontB, align: "right" });
          y -= 20;
        }
        if (b.data.tasks.length) {
          ensure(30);
          text(`Afgeronde taken (${b.data.tasks.length})`, M, y, { size: 9.5, f: fontB });
          y -= 15;
          for (const t of b.data.tasks) {
            ensure(14);
            page.drawCircle({ x: M + 3, y: y + 3, size: 1.6, color: RASPBERRY });
            text(fit(t.title, font, 9, W * 0.72), M + 10, y, { size: 9 });
            text(new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(t.date)), M + W, y, { size: 8.5, color: MUTED, align: "right" });
            y -= 14;
          }
        }
        if (!b.data.note.trim() && !b.data.hours.length && !b.data.tasks.length) paragraph("Geen werkzaamheden vastgelegd.", { color: MUTED });
        break;
      }
    }
    sourceLine(b);
    y -= 16;
  }

  // ── Voettekst (niet op het voorblad)
  const foot = [company?.legalName ?? company?.companyName ?? "De Leo Media", company?.website, company?.email].filter(Boolean).join(" · ");
  pages.forEach((p, i) => {
    if (i === 0) return;
    p.drawLine({ start: { x: M, y: 40 }, end: { x: A4.w - M, y: 40 }, thickness: 0.5, color: LINE });
    p.drawText(foot.slice(0, 120), { x: M, y: 26, size: 7.5, font, color: MUTED });
    const pn = `Pagina ${i} van ${pages.length - 1}`;
    p.drawText(pn, { x: A4.w - M - font.widthOfTextAtSize(pn, 7.5), y: 26, size: 7.5, font, color: MUTED });
  });
  return doc.save();
}
