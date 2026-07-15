// Remplacement de vocabulaire optionnel.
//
// Le fichier `wording.md` (racine du projet, ignore par git) contient des
// correspondances "mot source : mot cible". S'il est absent, aucun remplacement
// n'est fait et les textes par defaut sont conserves. S'il est present, les
// textes affiches (passes par `w()`) sont traduits, en gerant automatiquement
// la casse, le pluriel et les accents du mot source.
//
// Format d'une ligne (voir wording.example.md) : `source : cible`
// Ecrire la forme singuliere minuscule ; les variantes (Majuscule, pluriel,
// accents) sont deduites automatiquement.

// Fichier optionnel : import.meta.glob renvoie un objet vide s'il n'existe pas,
// ce qui evite de casser le build quand wording.md est absent (ex: sur le depot).
const files = import.meta.glob("../../wording.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const raw = Object.values(files)[0] ?? "";

// Classes de caracteres accent-insensibles pour matcher le mot source.
const ACCENTS: Record<string, string> = {
  a: "aàâä",
  e: "eéèêë",
  i: "iîï",
  o: "oôö",
  u: "uùûü",
  c: "cç",
};

function escapeRe(ch: string): string {
  return ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function accentClass(word: string): string {
  return [...word]
    .map((ch) => {
      const set = ACCENTS[ch.toLowerCase()];
      return set ? `[${set}]` : escapeRe(ch);
    })
    .join("");
}

interface Rule {
  re: RegExp;
  to: string; // forme singuliere minuscule
}

function parseRules(md: string): Rule[] {
  const rules: Rule[] = [];
  for (const line of md.split(/\r?\n/)) {
    // Tolere les listes markdown ("- source : cible") ; ignore titres et vides.
    const trimmed = line.replace(/^\s*[-*]\s*/, "").trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith(">")) continue;
    const m = trimmed.match(/^(.+?)\s*[:=]\s*(.+?)$/);
    if (!m) continue;
    const from = m[1].trim().toLowerCase();
    const to = m[2].trim().toLowerCase();
    if (!from || !to) continue;
    // Mot entier, insensible a la casse ; (s?) capture un pluriel eventuel.
    rules.push({ re: new RegExp(`\\b${accentClass(from)}(s?)\\b`, "gi"), to });
  }
  return rules;
}

const rules = parseRules(raw);

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Applique les correspondances de wording.md a un texte affiche. */
export function w(text: string): string {
  if (rules.length === 0) return text;
  let out = text;
  for (const { re, to } of rules) {
    out = out.replace(re, (match: string, plural: string) => {
      let repl = plural ? `${to}s` : to;
      const first = match[0];
      if (first !== first.toLowerCase()) repl = capitalize(repl);
      return repl;
    });
  }
  return out;
}
