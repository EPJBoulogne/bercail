import { describe, it, expect } from "vitest";
import { parseChordProLine, formatAccidentals, stripChordPro } from "./chordpro";

describe("parseChordProLine", () => {
  it("pose l'accord sur le mot qui le suit", () => {
    const tokens = parseChordProLine("[G]Jésus est [C]Seigneur");
    expect(tokens).toEqual([
      { chord: "G", text: "Jésus", glued: false },
      { chord: null, text: "est", glued: false },
      { chord: "C", text: "Seigneur", glued: false },
    ]);
  });

  it("ne dérive pas quand les accords précédents sont longs", () => {
    // Régression : l'ancienne implémentation calait la ligne d'accords
    // avec des espaces et décalait chaque accord de la longueur cumulée
    // des précédents. Ici Gmaj7 (5 caractères) décalait F de 5 colonnes.
    const tokens = parseChordProLine("[Gmaj7]Jésus est [F]Seigneur et [Am]roi");
    expect(tokens.map((t) => [t.chord, t.text])).toEqual([
      ["Gmaj7", "Jésus"],
      [null, "est"],
      ["F", "Seigneur"],
      [null, "et"],
      ["Am", "roi"],
    ]);
  });

  it("marque comme collé un accord posé au milieu d'un mot", () => {
    const tokens = parseChordProLine("Jés[G]us");
    expect(tokens).toEqual([
      { chord: null, text: "Jés", glued: false },
      { chord: "G", text: "us", glued: true },
    ]);
  });

  it("ne colle pas un accord qui suit un espace", () => {
    const tokens = parseChordProLine("Jésus [G]est");
    expect(tokens[1]).toEqual({ chord: "G", text: "est", glued: false });
  });

  it("garde deux accords consécutifs comme deux jetons distincts", () => {
    expect(parseChordProLine("[G][C]")).toEqual([
      { chord: "G", text: "", glued: false },
      { chord: "C", text: "", glued: false },
    ]);
    expect(parseChordProLine("[G] [C]")).toEqual([
      { chord: "G", text: "", glued: false },
      { chord: "C", text: "", glued: false },
    ]);
  });

  it("rend une ligne sans accord en jetons de paroles seuls", () => {
    expect(parseChordProLine("Gloire à Dieu")).toEqual([
      { chord: null, text: "Gloire", glued: false },
      { chord: null, text: "à", glued: false },
      { chord: null, text: "Dieu", glued: false },
    ]);
  });

  it("renvoie une liste vide sur une ligne vide", () => {
    expect(parseChordProLine("")).toEqual([]);
    expect(parseChordProLine("   ")).toEqual([]);
  });

  it("ignore les espaces multiples sans créer de jetons vides", () => {
    expect(parseChordProLine("Gloire   à")).toEqual([
      { chord: null, text: "Gloire", glued: false },
      { chord: null, text: "à", glued: false },
    ]);
  });
});

describe("formatAccidentals", () => {
  it("convertit le dièse", () => {
    expect(formatAccidentals("C#")).toBe("C♯");
    expect(formatAccidentals("F#m7")).toBe("F♯m7");
  });

  it("convertit le bémol de fondamentale et de basse", () => {
    expect(formatAccidentals("Bb")).toBe("B♭");
    expect(formatAccidentals("Bbm7")).toBe("B♭m7");
    expect(formatAccidentals("C/Bb")).toBe("C/B♭");
  });

  it("convertit le bémol d'altération devant un chiffre", () => {
    expect(formatAccidentals("Cmaj7b5")).toBe("Cmaj7♭5");
    expect(formatAccidentals("G7b9")).toBe("G7♭9");
  });

  it("convertit les degrés Nashville, exposants compris", () => {
    expect(formatAccidentals("b7")).toBe("♭7");
    expect(formatAccidentals("#4")).toBe("♯4");
    expect(formatAccidentals("b3m⁷")).toBe("♭3m⁷");
    expect(formatAccidentals("1b⁵")).toBe("1♭⁵");
  });

  it("laisse intact un b qui n'est pas une altération", () => {
    expect(formatAccidentals("Bsus4")).toBe("Bsus4");
    expect(formatAccidentals("Cadd9")).toBe("Cadd9");
    expect(formatAccidentals("Bm")).toBe("Bm");
  });
});

describe("stripChordPro", () => {
  it("retire les accords et les accolades de section", () => {
    expect(stripChordPro("{Refrain}\n[G]Jésus est [C]Seigneur")).toBe(
      "Refrain\nJésus est Seigneur"
    );
  });
});
