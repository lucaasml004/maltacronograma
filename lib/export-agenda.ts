import type {AgendaEntry} from "./schedule";
import {dailyTimes, largeArt, largeTimes, partyTimes, raidTimes} from "./schedule";

export async function exportAgenda({
  entries,
  date,
  label,
  tab,
  copy = false,
}: {
  entries: AgendaEntry[];
  date: string;
  label: string;
  tab: string;
  copy?: boolean;
}): Promise<boolean> {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1920;
  canvas.height = 1080;
  const g = canvas.getContext("2d");
  if (!g) throw Error("Canvas unavailable.");
  const load = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = src;
    });
  const [brand, symbol] = await Promise.all([load("/malta-brand.webp"), load("/malta-symbol-512.webp")]);
  const bg = "#0b0b10",
    panel = "#15151c",
    line = "#30303c",
    muted = "#9696a8",
    accent = "#ff234f";
  const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = fill;
    g.fill();
  };
  const text = (value: string, x: number, y: number, size: number, color = "#fff", display = false) => {
    g.font = display
      ? "italic 800 " + size + 'px "Barlow Condensed", Arial'
      : "500 " + size + 'px "DM Sans", Arial';
    g.fillStyle = color;
    g.fillText(value, x, y);
  };
  const fit = (value: string, w: number) => {
    let v = value;
    while (v.length && g.measureText(v + "…").width > w) v = v.slice(0, -1);
    return v === value ? v : v + "…";
  };
  const centered = (
    value: string,
    x: number,
    y: number,
    width: number,
    size: number,
    color = "#fff",
    display = false,
  ) => {
    g.save();
    g.textAlign = "center";
    g.font = display
      ? "italic 800 " + size + 'px "Barlow Condensed", Arial'
      : "500 " + size + 'px "DM Sans", Arial';
    text(fit(value, width), x + width / 2, y, size, color, display);
    g.restore();
  };
  const find = (kind: string, time: string, lane = 0) =>
    entries.find((e) => e.kind === kind && e.time === time && (e.lane || 0) === lane);
  const hour = (t: string) => (t.endsWith(":00") ? t.slice(0, 2) + "H" : t.replace(":", "H"));
  rect(0, 0, 1920, 1080, bg);
  g.save();
  g.beginPath();
  g.rect(1230, 0, 690, 220);
  g.clip();
  g.globalAlpha = 0.6;
  g.drawImage(brand, 1125, -110, 850, 478);
  g.restore();
  const shade = g.createLinearGradient(1230, 0, 1650, 0);
  shade.addColorStop(0, bg);
  shade.addColorStop(1, "#0b0b1000");
  g.fillStyle = shade;
  g.fillRect(1230, 0, 690, 220);
  g.drawImage(symbol, 60, 45, 65, 65);
  text("MALTA", 145, 87, 48, "#fff", true);
  text("ROLEPLAY / SANTA GROUP", 147, 110, 12, muted);
  text(tab === "schedule" ? "CRONOGRAMA DA CIDADE" : "CRONOGRAMA DE CONFRONTOS", 60, 184, 52, "#fff", true);
  text(label + "  /  HORA DE PORTUGAL", 60, 218, 17, muted);
  rect(60, 243, 1800, 1, line);
  if (tab === "schedule") {
    text("EVENTOS GRANDES", 60, 281, 24, "#fff", true);
    for (let i = 0; i < largeTimes.length; i++) {
      const e = find("event", largeTimes[i]),
        x = 60 + i * 455,
        y = 300,
        w = 435,
        h = 285;
      rect(x, y, w, h, panel, 12);
      g.save();
      g.beginPath();
      g.roundRect(x, y, w, h, 12);
      g.clip();
      // Imagem carregada, senão a imagem por defeito do horário (apagada se ainda não há evento).
      const image = await load(e?.image || largeArt[largeTimes[i]]);
      const scale = Math.max(w / image.width, h / image.height);
      g.globalAlpha = e?.name ? 1 : 0.28;
      g.drawImage(
        image,
        x + (w - image.width * scale) / 2,
        y + (h - image.height * scale) / 2,
        image.width * scale,
        image.height * scale,
      );
      g.globalAlpha = 1;
      if (!e?.name) centered("Por anunciar", x + 20, y + 155, w - 40, 21, "#d6cbdc");
      const fade = g.createLinearGradient(0, y + 100, 0, y + h);
      fade.addColorStop(0, "#0000");
      fade.addColorStop(1, "#09090e");
      g.fillStyle = fade;
      g.fillRect(x, y, w, h);
      g.restore();
      rect(x + 18, y + 18, 100, 38, accent, 7);
      text(hour(largeTimes[i]), x + 34, y + 46, 27, "#fff", true);
      if (e?.name) {
        g.font = 'italic 800 34px "Barlow Condensed"';
        centered(e.name.toUpperCase(), x + 21, y + h - 25, w - 42, 34, "#fff", true);
      }
    }
    for (const section of [
      {kind: "event", times: dailyTimes, x: 60, title: "EVENTOS DIÁRIOS"},
      {kind: "party", times: partyTimes, x: 980, title: "FESTAS"},
    ]) {
      rect(section.x, 615, 880, 373, panel, 12);
      rect(section.x, 615, 5, 50, accent, 2);
      text(section.title, section.x + 24, 650, 28, "#fff", true);
      section.times.forEach((time, i) => {
        const y = 671 + i * 27;
        rect(section.x + 20, y + 26, 840, 1, "#25252f");
        text(hour(time), section.x + 24, y + 20, 21, accent, true);
        g.font = '500 17px "DM Sans"';
        centered(find(section.kind, time)?.name || "", section.x + 120, y + 19, 725, 17, "#e8e8f0");
      });
    }
  } else {
    text("HORÁRIO", 78, 281, 14, muted);
    text("CONFRONTO 01", 240, 281, 14, muted);
    text("CONFRONTO 02", 1065, 281, 14, muted);
    raidTimes.forEach((time, i) => {
      const y = 301 + i * 51;
      rect(60, y, 135, 44, "#26111c", 8);
      text(time, 82, y + 32, 29, "#ff6384", true);
      for (let lane = 0; lane < 2; lane++) {
        const x = 215 + lane * 825,
          w = 800,
          e = find("raid", time, lane);
        rect(x, y, w, 44, panel, 8);
        if (e) {
          g.font = 'italic 800 24px "Barlow Condensed"';
          const f1 = fit(e.faction1.toUpperCase(), 330),
            vs = "  VS  ",
            f2 = fit(e.faction2.toUpperCase(), 330);
          centered(f1, x + 22, y + 22, 340, 24, "#fff", true);
          centered(vs.trim(), x + 362, y + 22, 76, 24, accent, true);
          centered(f2, x + 438, y + 22, 340, 24, "#fff", true);
          g.font = '500 13px "DM Sans"';
          centered(
            (e.location + "   /   RÁDIO " + e.radio).toUpperCase(),
            x + 22,
            y + 39,
            756,
            13,
            "#b9aec6",
          );
        } else {
          centered("Horário livre", x + 22, y + 29, w - 44, 16, "#77778c");
        }
      }
    });
  }
  rect(60, 1017, 1800, 1, line);
  g.drawImage(symbol, 60, 1031, 24, 24);
  text("MALTA ROLEPLAY / SANTA GROUP", 96, 1049, 13, muted);
  text(date + "  ·  EUROPE/LISBON", 1560, 1049, 13, muted);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw Error("PNG export failed.");
  // Copiar para a área de transferência (colar direto no Discord); se o browser não deixar, descarrega.
  if (copy && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([new ClipboardItem({"image/png": blob})]);
      return true;
    } catch {}
  }
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = "malta-" + (tab === "schedule" ? "cronograma" : "assaltos") + "-" + date + ".png";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return false;
}
