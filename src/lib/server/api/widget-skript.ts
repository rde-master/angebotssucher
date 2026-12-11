/**
 * Fertiges Scriptable-Skript (iPhone-Widget, Größen klein und mittel) mit eingesetzter
 * App-Adresse und Widget-Token. Daten kommen von GET /api/v1/widget.
 */
export function widgetSkript(appUrl: string, token: string): string {
	return `// Angebotssucher – Widget für Scriptable (klein und mittel)
// Funktioniert nur, wenn das iPhone die App erreicht (Heimnetz oder Tailscale).
const APP = ${JSON.stringify(appUrl)};
const TOKEN = ${JSON.stringify(token)};

const familie = config.widgetFamily || "medium";
const klein = familie === "small";

const text = Color.dynamic(new Color("#111827"), new Color("#f3f4f6"));
const grau = Color.dynamic(new Color("#6b7280"), new Color("#9ca3af"));
const akzent = Color.dynamic(new Color("#1d4ed8"), new Color("#60a5fa"));

async function laden() {
  const req = new Request(APP + "/api/v1/widget");
  req.headers = { Authorization: "Bearer " + TOKEN };
  req.timeoutInterval = 10;
  const daten = await req.loadJSON();
  if (req.response.statusCode !== 200) {
    throw new Error(daten && daten.fehler ? daten.fehler : "HTTP " + req.response.statusCode);
  }
  return daten;
}

function zeitText(beginn) {
  // beginn: "YYYY-MM-DDTHH:mm" (lokale Zeit)
  const [d, t] = beginn.split("T");
  const [, m, tag] = d.split("-");
  return tag + "." + m + ". " + t;
}

function kennzahl(stack, zahl, label) {
  const z = stack.addStack();
  z.centerAlignContent();
  const n = z.addText(String(zahl));
  n.font = Font.boldRoundedSystemFont(klein ? 18 : 20);
  n.textColor = zahl > 0 ? akzent : grau;
  z.addSpacer(6);
  const l = z.addText(label);
  l.font = Font.systemFont(klein ? 11 : 12);
  l.textColor = text;
  l.lineLimit = 1;
  l.minimumScaleFactor = 0.8;
}

const w = new ListWidget();
w.url = APP;
w.backgroundColor = Color.dynamic(new Color("#ffffff"), new Color("#1c1c1e"));
w.setPadding(12, 14, 12, 14);
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

const kopf = w.addText("Angebotssucher");
kopf.font = Font.semiboldSystemFont(11);
kopf.textColor = grau;
w.addSpacer(6);

try {
  const d = await laden();
  const zeile = w.addStack();
  const links = zeile.addStack();
  links.layoutVertically();
  links.spacing = 3;
  kennzahl(links, d.offeneAntworten, "ohne Antwort");
  kennzahl(links, d.eingang, "im Eingang");
  kennzahl(links, d.rueckfragen, "Rückfragen");

  if (!klein) {
    zeile.addSpacer(14);
    const rechts = zeile.addStack();
    rechts.layoutVertically();
    rechts.spacing = 3;
    const t = rechts.addText("Nächste Termine");
    t.font = Font.semiboldSystemFont(11);
    t.textColor = grau;
    if (d.termine.length === 0) {
      const k = rechts.addText("keine");
      k.font = Font.systemFont(12);
      k.textColor = grau;
    }
    for (const termin of d.termine.slice(0, 3)) {
      const z = rechts.addText(zeitText(termin.beginn) + " " + termin.firma);
      z.font = Font.systemFont(12);
      z.textColor = text;
      z.lineLimit = 1;
    }
  } else if (d.termine.length > 0) {
    w.addSpacer(4);
    const z = w.addText("▸ " + zeitText(d.termine[0].beginn));
    z.font = Font.systemFont(11);
    z.textColor = grau;
    z.lineLimit = 1;
  }
  zeile.addSpacer();
} catch (e) {
  const f = w.addText("Nicht erreichbar");
  f.font = Font.semiboldSystemFont(13);
  f.textColor = text;
  const h = w.addText("Im Heimnetz oder per Tailscale? " + e.message);
  h.font = Font.systemFont(10);
  h.textColor = grau;
  h.lineLimit = 3;
}
w.addSpacer();

if (config.runsInWidget) {
  Script.setWidget(w);
} else if (klein) {
  await w.presentSmall();
} else {
  await w.presentMedium();
}
Script.complete();
`;
}
