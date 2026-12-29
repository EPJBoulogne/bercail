import { describe, it, expect } from "vitest";
import { parseChord, transformChordProToNashville } from "./nashville";

describe("parseChord", () => {
  it("lit les vrais symboles comme leurs formes ASCII", () => {
    expect(parseChord("B♭m7/A♭")).toEqual(parseChord("Bbm7/Ab"));
    expect(parseChord("F♯")).toEqual(parseChord("F#"));
  });
});

describe("transformChordProToNashville", () => {
  it("donne les mêmes degrés quelle que soit l'écriture de l'altération", () => {
    expect(transformChordProToNashville("[B♭]Gloire [F♯m]à", "C")).toBe("[b7]Gloire [#4m]à");
    expect(transformChordProToNashville("[Bb]Gloire [F#m]à", "C")).toBe("[b7]Gloire [#4m]à");
  });
});
