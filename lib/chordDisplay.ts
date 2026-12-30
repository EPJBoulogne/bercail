import { formatAccidentals } from "./chordpro";

/** Les trois notations proposées pour un même accord. */
export type ChordDisplayMode = "chords" | "solfege" | "nashville";

const NOTE_TO_SOLFEGE: Record<string, string> = {
  C: "Do",
  D: "Ré",
  E: "Mi",
  F: "Fa",
  G: "Sol",
  A: "La",
  B: "Si",
};

/**
 * Convertit un accord en notation latine, en Do fixe : Do vaut toujours
 * C, quelle que soit la tonalité. Le Do mobile ferait doublon avec le
 * mode Nashville, qui est déjà une notation relative.
 *
 * Seules la fondamentale et la basse d'un accord slash sont traduites ;
 * l'altération et le suffixe sont conservés tels quels, et les symboles
 * sont posés ensuite par formatAccidentals.
 *   C → Do · Am7 → Lam7 · C#m → Do#m → Do♯m · C/E → Do/Mi
 *
 * Un jeton que parseChord ne reconnaît pas reste intact : la table ne
 * contient que des majuscules, donc un "f" minuscule n'est pas traduit,
 * exactement comme il n'est pas transposé en Nashville.
 */
export function chordToSolfege(chord: string): string {
  return chord.replace(
    /(^|\/)([A-G])/g,
    (_match, separator: string, letter: string) => separator + NOTE_TO_SOLFEGE[letter]
  );
}

/**
 * Met un accord en forme pour le mode demandé.
 *
 * En mode Nashville, le texte a déjà été transformé en degrés en amont
 * par transformChordProToNashville : il ne reste que les symboles à
 * poser.
 */
export function formatChord(chord: string, mode: ChordDisplayMode): string {
  return formatAccidentals(mode === "solfege" ? chordToSolfege(chord) : chord);
}
