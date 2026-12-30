import { parseChordProLine, type ChordProToken } from "@/lib/chordpro";
import { formatChord, type ChordDisplayMode } from "@/lib/chordDisplay";
import { transformChordProToNashville } from "@/lib/nashville";

export function ChordProView({
  text,
  mode = "chords",
  keyRoot,
  unknownChords,
}: {
  text: string;
  mode?: ChordDisplayMode;
  keyRoot?: string;
  /**
   * Accords que parseChord ne sait pas lire, signalés visuellement.
   * En mode Nashville ils gardent leur texte d'origine puisqu'ils ne
   * sont pas transposés, donc la comparaison fonctionne dans les deux
   * modes.
   */
  unknownChords?: string[];
}) {
  const displayText = mode === "nashville" && keyRoot
    ? transformChordProToNashville(text, keyRoot)
    : text;
  const unknownSet = new Set(unknownChords ?? []);

  return (
    <div className="font-mono text-xs leading-tight">
      {displayText.split("\n").map((line, i) => {
        const sectionLabel = line.match(/^\{([^}]+)\}$/);
        if (sectionLabel) {
          return (
            <div key={i} className="font-sans font-semibold text-gray-500 mt-3 mb-1">
              {sectionLabel[1]}
            </div>
          );
        }

        const tokens = parseChordProLine(line);
        const hasChords = tokens.some((t) => t.chord !== null);

        // Ligne sans aucun accord : pas de rangée d'accords vide, sinon
        // chaque ligne de paroles seule occuperait le double de hauteur.
        if (!hasChords) {
          return (
            <div key={i} className="my-1.5">
              {tokens.map((t) => t.text).join(" ") || "\u00A0"}
            </div>
          );
        }

        // Les jetons collés (accord en milieu de mot) sont regroupés :
        // à l'intérieur d'un groupe aucun retour à la ligne n'est permis,
        // entre les groupes le navigateur coupe librement.
        const groups: ChordProToken[][] = [];
        for (const token of tokens) {
          if (token.glued && groups.length > 0) {
            groups[groups.length - 1].push(token);
          } else {
            groups.push([token]);
          }
        }

        return (
          <div
            key={i}
            className="flex flex-wrap items-end my-1.5"
            style={{ columnGap: "1ch" }}
          >
            {groups.map((group, gi) => (
              <span key={gi} className="inline-flex items-end whitespace-nowrap">
                {group.map((token, ti) => {
                  const isUnknown = token.chord !== null && unknownSet.has(token.chord);
                  return (
                    <span key={ti} className="inline-block">
                      <span
                        className={
                          isUnknown
                            ? "block font-semibold text-warning underline decoration-dotted underline-offset-2"
                            : "block font-semibold text-danger"
                        }
                        title={isUnknown ? "Accord non reconnu" : undefined}
                      >
                        {token.chord ? formatChord(token.chord, mode) : "\u00A0"}
                      </span>
                      <span className="block">{token.text || "\u00A0"}</span>
                    </span>
                  );
                })}
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
}
