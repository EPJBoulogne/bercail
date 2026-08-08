export function stripChordPro(text: string): string {
  return text
    .replace(/^\{([^}]+)\}$/gm, "$1") // garde le nom de la section, sans les accolades
    .replace(/\[([^\]]+)\]/g, "");
}

export function parseChordProLine(line: string) {
  const regex = /\[([^\]]+)\]/g;
  let lyric = "";
  let chordLine = "";
  let lastIndex = 0;
  let isFirstChord = true;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    const before = line.slice(lastIndex, match.index);
    lyric += before;
    // Au moins un espace entre deux accords consécutifs sans parole
    // entre eux, pour qu'ils ne fusionnent jamais visuellement en un
    // seul token — surtout trompeur en mode Nashville ("1⁷"+"4" collés
    // pourrait se lire comme un seul nombre).
    const padding = before.length === 0 && !isFirstChord ? 1 : before.length;
    chordLine += " ".repeat(padding);
    chordLine += match[1].trim();
    isFirstChord = false;
    lastIndex = regex.lastIndex;
  }
  lyric += line.slice(lastIndex);
  return { chordLine, lyric };
}