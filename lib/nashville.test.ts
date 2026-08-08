import { describe, it, expect } from "vitest";
import { parseChord, resolveKey, chordToNashville } from "./nashville";

describe("parseChord", () => {
  it("parse un accord mineur avec extension", () => {
    expect(parseChord("Dm7")).toEqual({
      root: "D",
      isMinor: true,
      suffix: "7",
      bass: null,
    });
  });

  it("ne confond pas maj7 avec un accord mineur", () => {
    expect(parseChord("Cmaj7")).toEqual({
      root: "C",
      isMinor: false,
      suffix: "maj7",
      bass: null,
    });
  });

  it("parse un accord slash", () => {
    expect(parseChord("C/E")).toEqual({
      root: "C",
      isMinor: false,
      suffix: "",
      bass: "E",
    });
  });

  it("renvoie null pour une entrée non reconnue", () => {
    expect(parseChord("N.C.")).toBeNull();
  });
});

describe("resolveKey", () => {
  it("détecte fa majeur sur l'exemple Dm/Bb/F/C, terminé sur F", () => {
    const chords = ["D", "Bb", "F", "C"].map((c) => parseChord(c)!);
    chords[0].isMinor = true; // Dm
    const result = resolveKey(chords);
    expect(result.key).toBe("F");
    expect(result.confident).toBe(true);
  });

  it("départage Am/F/C par le dernier accord (do majeur)", () => {
    const chords = ["A", "F", "C"].map((c) => parseChord(c)!);
    chords[0].isMinor = true; // Am
    const result = resolveKey(chords);
    expect(result.key).toBe("C");
    expect(result.confident).toBe(true);
  });

  it("tolère un bVII emprunté sans casser la détection", () => {
    const chords = ["G", "D", "Em", "C", "Bb"].map((c) => {
      const parsed = parseChord(c)!;
      return parsed;
    });
    chords[2].isMinor = true; // Em
    const result = resolveKey(chords);
    expect(result.key).toBe("G");
  });

it("tolère la dominante majeure du relatif mineur (Ruah : Dm-Gm-A-Dm)", () => {
  const chords = ["D", "G", "A", "D"].map((c) => parseChord(c)!);
  chords[0].isMinor = true; // Dm
  chords[1].isMinor = true; // Gm
  chords[3].isMinor = true; // Dm
  const result = resolveKey(chords);
  expect(result.key).toBe("F");
});

it("ne plante pas sur un tableau d'accords vide", () => {
  const result = resolveKey([]);
  expect(result.confident).toBe(false);
  expect(result.key).toBeNull();
});

it("écrit les extensions numériques en exposant pour éviter l'ambiguïté", () => {
  const chord = parseChord("E7")!;
  expect(chordToNashville(chord, "E")).toBe("1⁷");
});


});

describe("chordToNashville", () => {
  it("convertit Dm7 en 6m7 dans la tonalité de F", () => {
    const chord = parseChord("Dm7")!;
   expect(chordToNashville(chord, "F")).toBe("6m⁷");
  });

  it("convertit un accord slash", () => {
    const chord = parseChord("C/E")!;
    expect(chordToNashville(chord, "C")).toBe("1/3");
  });
});