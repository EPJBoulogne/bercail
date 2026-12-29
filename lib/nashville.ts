export type ParsedChord = {
  root: string;       // "C", "C#", "Bb"...
  isMinor: boolean;
  suffix: string;      // "7", "sus4", "add9", "" si rien
  bass: string | null; // "E" pour un accord slash C/E, sinon null
};

const NOTE_TO_SEMITONE: Record<string, number> = {
  C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5,
  "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11,
};

const SEMITONE_TO_SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function parseChord(raw: string): ParsedChord | null {
  // Un accord saisi avec les vrais symboles (B♭, F♯) est ramené aux formes
  // ASCII, seules connues de NOTE_TO_SEMITONE.
  const trimmed = raw.trim().replace(/♯/g, "#").replace(/♭/g, "b");
  if (!trimmed) return null;

  const [chordPart, bassPart] = trimmed.split("/");

  // Fondamentale : une lettre A-G, suivie optionnellement de # ou b.
  const rootMatch = chordPart.match(/^([A-G])([#b]?)/);
  if (!rootMatch) return null;
  const root = rootMatch[1] + rootMatch[2];
  if (!(root in NOTE_TO_SEMITONE)) return null;

  const rest = chordPart.slice(rootMatch[0].length);

  // "maj7"/"maj9" ne doit jamais être confondu avec un "m" mineur :
  // on vérifie l'absence de "maj" avant de chercher un "m" isolé.
  const isMinor = /^m(?!aj)/.test(rest);
  const suffix = isMinor ? rest.slice(1) : rest;

  const bass = bassPart ? bassPart.trim() : null;
  if (bass && !(bass in NOTE_TO_SEMITONE)) {
    // Basse non reconnue : on garde quand même l'accord, la basse
    // sera juste ignorée à l'affichage plutôt que de tout rejeter.
    return { root, isMinor, suffix, bass: null };
  }

  return { root, isMinor, suffix, bass };
}

// Pour une tonalité majeure donnée (ex. "F"), les 7 degrés et leur
// qualité naturelle : I, ii, iii, IV, V, vi, vii°
const MAJOR_SCALE_INTERVALS = [0, 2, 4, 5, 7, 9, 11];
const DEGREE_IS_MINOR = [false, true, true, false, false, true, true]; // vii° traité comme mineur pour le matching

function getDiatonicChords(keyRoot: string): { semitone: number; isMinor: boolean }[] {
  const rootSemitone = NOTE_TO_SEMITONE[keyRoot];
  return MAJOR_SCALE_INTERVALS.map((interval, i) => ({
    semitone: (rootSemitone + interval) % 12,
    isMinor: DEGREE_IS_MINOR[i],
  }));
}

export function detectKey(chords: ParsedChord[]): { key: string; score: number }[] {
  const candidates = SEMITONE_TO_SHARP.map((keyRoot) => {
    const scoring = getScoringChords(keyRoot);
    const matchCount = chords.filter((c) => {
      const chordSemitone = NOTE_TO_SEMITONE[c.root];
      return scoring.some((d) => d.semitone === chordSemitone && d.isMinor === c.isMinor);
    }).length;
    return { key: keyRoot, score: matchCount / chords.length };
  });

  return candidates.sort((a, b) => b.score - a.score);
}

const INTERVAL_TO_DEGREE: Record<number, string> = {
  0: "1", 1: "b2", 2: "2", 3: "b3", 4: "3", 5: "4",
  6: "#4", 7: "5", 8: "b6", 9: "6", 10: "b7", 11: "7",
};

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
  "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
};

function formatSuffix(suffix: string): string {
  // Les chiffres du suffixe (7, 9, sus4, add9...) passent en exposant
  // pour ne jamais se confondre avec le numéro de degré qui précède.
  return suffix.replace(/[0-9]/g, (d) => SUPERSCRIPT_DIGITS[d]);
}

export function chordToNashville(chord: ParsedChord, keyRoot: string): string {
  const keySemitone = NOTE_TO_SEMITONE[keyRoot];
  const chordSemitone = NOTE_TO_SEMITONE[chord.root];
  const interval = (chordSemitone - keySemitone + 12) % 12;
  const degree = INTERVAL_TO_DEGREE[interval];

  let result = degree + (chord.isMinor ? "m" : "") + formatSuffix(chord.suffix);

  if (chord.bass) {
    const bassSemitone = NOTE_TO_SEMITONE[chord.bass];
    const bassInterval = (bassSemitone - keySemitone + 12) % 12;
    result += "/" + INTERVAL_TO_DEGREE[bassInterval];
  }

  return result;
}
// bVII majeur (emprunt mixolydien) : très fréquent dans le style
// louange moderne. Traité comme un degré normal pour le score, pour
// ne pas pénaliser à tort la bonne tonalité à cause d'un emprunt courant.
function getScoringChords(keyRoot: string): { semitone: number; isMinor: boolean }[] {
  const diatonic = getDiatonicChords(keyRoot);
  const keySemitone = NOTE_TO_SEMITONE[keyRoot];

  // bVII majeur (emprunt mixolydien) — très fréquent en louange moderne.
  const borrowedBVII = { semitone: (keySemitone + 10) % 12, isMinor: false };

  // Dominante majeure du relatif mineur (emprunt à la gamme mineure
  // harmonique) — la même position que le iii naturellement mineur
  // de la gamme majeure, mais joué majeur. Ex. en fa majeur/ré mineur :
  // le iii est naturellement Am, souvent joué A à la place.
  const borrowedMinorDominant = { semitone: (keySemitone + 4) % 12, isMinor: false };

  return [...diatonic, borrowedBVII, borrowedMinorDominant];
}

function getStrictScore(chords: ParsedChord[], keyRoot: string): number {
  const diatonic = getDiatonicChords(keyRoot);
  const matchCount = chords.filter((c) => {
    const chordSemitone = NOTE_TO_SEMITONE[c.root];
    return diatonic.some((d) => d.semitone === chordSemitone && d.isMinor === c.isMinor);
  }).length;
  return matchCount / chords.length;
}

export type KeyDetectionResult = {
  key: string | null;
  confident: boolean;
  alternatives: string[];
};

export function resolveKey(orderedChords: ParsedChord[]): KeyDetectionResult {
  if (orderedChords.length === 0) {
    return { key: null, confident: false, alternatives: [] };
  }

  const scored = detectKey(orderedChords);
  const topScore = scored[0].score;
  const tied = scored.filter((c) => c.score === topScore).map((c) => c.key);

  if (tied.length === 1) {
    return { key: tied[0], confident: true, alternatives: [] };
  }

  // Départage 1 : parmi les candidates à égalité, celle qui nécessite
  // le moins d'emprunts (bVII) est la plus probable — le chant
  // "appartient" davantage à cette tonalité, moins d'exceptions.
  const strictScored = tied
    .map((key) => ({ key, strict: getStrictScore(orderedChords, key) }))
    .sort((a, b) => b.strict - a.strict);
  const topStrict = strictScored[0].strict;
  const strictWinners = strictScored.filter((s) => s.strict === topStrict).map((s) => s.key);

  if (strictWinners.length === 1) {
    return {
      key: strictWinners[0],
      confident: true,
      alternatives: tied.filter((k) => k !== strictWinners[0]),
    };
  }

  // Départage 2 : le dernier accord du chant est presque toujours la tonique.
  const lastChord = orderedChords[orderedChords.length - 1];
  const lastMatch = strictWinners.find((k) => k === lastChord.root && !lastChord.isMinor);
  if (lastMatch) {
    return { key: lastMatch, confident: true, alternatives: strictWinners.filter((k) => k !== lastMatch) };
  }

  // Départage 3 : le premier accord, même logique, moins fiable.
  const firstChord = orderedChords[0];
  const firstMatch = strictWinners.find((k) => k === firstChord.root && !firstChord.isMinor);
  if (firstMatch) {
    return { key: firstMatch, confident: true, alternatives: strictWinners.filter((k) => k !== firstMatch) };
  }

  return { key: strictWinners[0], confident: false, alternatives: strictWinners.slice(1) };
}

export function transformChordProToNashville(text: string, keyRoot: string): string {
  return text.replace(/\[([^\]]+)\]/g, (match, chordText) => {
    const parsed = parseChord(chordText);
    if (!parsed) return match; // accord non reconnu : inchangé plutôt que cassé
    return `[${chordToNashville(parsed, keyRoot)}]`;
  });
}

// Extrait tous les accords d'un texte ChordPro, dans l'ordre —
// nécessaire pour resolveKey, qui a besoin de l'ordre (dernier
// accord = signal de tonique le plus fiable).
export function extractOrderedChords(text: string): ParsedChord[] {
  const matches = text.match(/\[([^\]]+)\]/g) || [];
  return matches
    .map((m) => parseChord(m.slice(1, -1)))
    .filter((c): c is ParsedChord => c !== null);
}
/**
 * Liste les accords d'un texte ChordPro que parseChord ne sait pas lire,
 * sans doublon et dans l'ordre d'apparition.
 *
 * Ces accords ne sont ni transposés en Nashville ni comptés dans la
 * détection de tonalité : ils s'affichent tels quels. L'information
 * existait déjà (parseChord renvoie null), elle n'était simplement
 * jamais remontée à l'utilisateur.
 */
export function findUnknownChords(text: string): string[] {
  const matches = text.match(/\[([^\]]+)\]/g) || [];
  const unknown: string[] = [];
  for (const m of matches) {
    const raw = m.slice(1, -1).trim();
    if (!raw) continue;
    if (parseChord(raw) === null && !unknown.includes(raw)) {
      unknown.push(raw);
    }
  }
  return unknown;
}
