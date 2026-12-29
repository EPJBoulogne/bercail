export function stripChordPro(text: string): string {
  return text
    .replace(/^\{([^}]+)\}$/gm, "$1") // garde le nom de la section, sans les accolades
    .replace(/\[([^\]]+)\]/g, "");
}

const SUPERSCRIPT_DIGITS = "⁰¹²³⁴⁵⁶⁷⁸⁹";

/**
 * Remplace les altérations ASCII par les vrais symboles musicaux.
 *
 * Uniquement à l'affichage : les accords restent stockés en "C#" / "Bb"
 * en base. Convertir à la source casserait la détection de tonalité
 * (NOTE_TO_SEMITONE est indexé sur les formes ASCII) et la comparaison
 * avec les chants du portail.
 *
 * Deux formes de bémol à reconnaître, et aucune autre :
 *  - après une lettre de note, pour la fondamentale et la basse (Bb, C/Ab)
 *  - devant un chiffre, pour les altérations de suffixe et les degrés
 *    Nashville (b5, b9, b7), y compris quand le chiffre est en exposant
 *
 * Un "b" ailleurs n'est jamais une altération et reste intact : le B
 * majuscule de "Bsus4", le "b" de mots comme "add" n'existe pas, etc.
 */
export function formatAccidentals(chord: string): string {
  return chord
    .replace(/#/g, "♯")
    .replace(/([A-G])b/g, "$1♭")
    .replace(new RegExp(`b(?=[0-9${SUPERSCRIPT_DIGITS}])`, "g"), "♭");
}

export type ChordProToken = {
  /** L'accord posé au-dessus de ce fragment, ou null s'il n'y en a pas */
  chord: string | null;
  /** Le fragment de paroles sous l'accord — jamais d'espace à l'intérieur */
  text: string;
  /**
   * true quand ce jeton se recolle au précédent sans espace : cas d'un
   * accord posé au milieu d'un mot (Jés[G]us). L'affichage les regroupe
   * pour qu'aucun retour à la ligne ne vienne couper le mot.
   */
  glued: boolean;
};

/**
 * Découpe une ligne ChordPro en jetons affichables : un accord posé
 * au-dessus du fragment de paroles qui le suit.
 *
 * Le découpage se fait aux frontières de mots ET aux accords. Chaque
 * accord est ainsi positionné au-dessus de son propre fragment, sans
 * aucun calcul de colonnes — ce qui supprime la dérive de l'ancienne
 * approche (une ligne d'accords calée par des espaces, qui décalait
 * chaque accord de la longueur cumulée des précédents) et permet au
 * navigateur de revenir à la ligne entre les mots.
 */
export function parseChordProLine(line: string): ChordProToken[] {
  const tokens: ChordProToken[] = [];

  // Le jeton en cours est gardé à plat, en variables simples, plutôt
  // que dans un objet réaffecté : réaffecter un objet lu et écrit
  // depuis des fonctions imbriquées rend l'inférence de TypeScript
  // circulaire (le type du jeton dépend d'une valeur qui en dépend).
  let isOpen = false;
  let chord: string | null = null;
  let text = "";
  let glued = false;
  let pendingGlue = false;

  function flush(): void {
    if (isOpen && (text !== "" || chord !== null)) {
      tokens.push({ chord, text, glued });
    }
    isOpen = false;
    chord = null;
    text = "";
    glued = false;
  }

  function addText(chunk: string): void {
    for (const ch of chunk) {
      // Un espace ferme le jeton courant : c'est là, et seulement là,
      // que le navigateur aura le droit de revenir à la ligne.
      if (ch === " " || ch === "\t") {
        flush();
        pendingGlue = false;
        continue;
      }
      if (!isOpen) {
        isOpen = true;
        glued = pendingGlue;
        pendingGlue = false;
      }
      text += ch;
    }
  }

  const regex = /\[([^\]]+)\]/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    addText(line.slice(lastIndex, match.index));
    // Un accord ouvre toujours un nouveau jeton. S'il arrive alors que
    // des paroles sont déjà en cours, c'est qu'il tombe en milieu de mot.
    const midWord: boolean = isOpen && text !== "";
    flush();
    isOpen = true;
    chord = match[1].trim();
    text = "";
    glued = midWord;
    pendingGlue = false;
    lastIndex = regex.lastIndex;
  }

  addText(line.slice(lastIndex));
  flush();

  return tokens;
}
