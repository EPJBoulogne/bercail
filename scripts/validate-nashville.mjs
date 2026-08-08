// Fait tourner la détection de tonalité Nashville sur tous les chants
// du répertoire, et liste les cas incertains ou suspects à vérifier
// manuellement avant de brancher la fonctionnalité dans l'app.
//
// Usage : node scripts/validate-nashville.mjs
// (à lancer depuis la racine du projet, .env.local doit être rempli)

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";

function loadEnvLocal() {
  const content = readFileSync(new URL("../.env.local", import.meta.url), "utf-8");
  for (const line of content.split("\n")) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match) process.env[match[1]] = match[2].trim();
  }
}
loadEnvLocal();

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

// --- Copie de la logique de lib/nashville.ts pour un script Node autonome ---

const NOTE_TO_SEMITONE = {
  C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5,
  "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11,
};
const SEMITONE_TO_SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const MAJOR_SCALE_INTERVALS = [0, 2, 4, 5, 7, 9, 11];
const DEGREE_IS_MINOR = [false, true, true, false, false, true, true];

function parseChord(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const [chordPart, bassPart] = trimmed.split("/");
  const rootMatch = chordPart.match(/^([A-G])([#b]?)/);
  if (!rootMatch) return null;
  const root = rootMatch[1] + rootMatch[2];
  if (!(root in NOTE_TO_SEMITONE)) return null;
  const rest = chordPart.slice(rootMatch[0].length);
  const isMinor = /^m(?!aj)/.test(rest);
  const suffix = isMinor ? rest.slice(1) : rest;
  const bass = bassPart ? bassPart.trim() : null;
  if (bass && !(bass in NOTE_TO_SEMITONE)) return { root, isMinor, suffix, bass: null };
  return { root, isMinor, suffix, bass };
}

function getDiatonicChords(keyRoot) {
  const rootSemitone = NOTE_TO_SEMITONE[keyRoot];
  return MAJOR_SCALE_INTERVALS.map((interval, i) => ({
    semitone: (rootSemitone + interval) % 12,
    isMinor: DEGREE_IS_MINOR[i],
  }));
}

function getScoringChords(keyRoot) {
  const diatonic = getDiatonicChords(keyRoot);
  const keySemitone = NOTE_TO_SEMITONE[keyRoot];
  const borrowedBVII = { semitone: (keySemitone + 10) % 12, isMinor: false };
  const borrowedMinorDominant = { semitone: (keySemitone + 4) % 12, isMinor: false };
  return [...diatonic, borrowedBVII, borrowedMinorDominant];
}

function getStrictScore(chords, keyRoot) {
  const diatonic = getDiatonicChords(keyRoot);
  const matchCount = chords.filter((c) => {
    const chordSemitone = NOTE_TO_SEMITONE[c.root];
    return diatonic.some((d) => d.semitone === chordSemitone && d.isMinor === c.isMinor);
  }).length;
  return matchCount / chords.length;
}

function detectKey(chords) {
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

function resolveKey(orderedChords) {
  if (orderedChords.length === 0) {
    return { key: null, confident: false, alternatives: [] };
  }
  const scored = detectKey(orderedChords);
  const topScore = scored[0].score;
  const tied = scored.filter((c) => c.score === topScore).map((c) => c.key);

  if (tied.length === 1) return { key: tied[0], confident: true, alternatives: [] };

  const strictScored = tied
    .map((key) => ({ key, strict: getStrictScore(orderedChords, key) }))
    .sort((a, b) => b.strict - a.strict);
  const topStrict = strictScored[0].strict;
  const strictWinners = strictScored.filter((s) => s.strict === topStrict).map((s) => s.key);

  if (strictWinners.length === 1) {
    return { key: strictWinners[0], confident: true, alternatives: tied.filter((k) => k !== strictWinners[0]) };
  }

  const lastChord = orderedChords[orderedChords.length - 1];
  const lastMatch = strictWinners.find((k) => k === lastChord.root && !lastChord.isMinor);
  if (lastMatch) {
    return { key: lastMatch, confident: true, alternatives: strictWinners.filter((k) => k !== lastMatch) };
  }

  const firstChord = orderedChords[0];
  const firstMatch = strictWinners.find((k) => k === firstChord.root && !firstChord.isMinor);
  if (firstMatch) {
    return { key: firstMatch, confident: true, alternatives: strictWinners.filter((k) => k !== firstMatch) };
  }

  return { key: strictWinners[0], confident: false, alternatives: strictWinners.slice(1) };
}

function extractChordTokens(chordProText) {
  const matches = chordProText.match(/\[([^\]]+)\]/g) || [];
  return matches.map((m) => m.slice(1, -1));
}

async function main() {
  const { data: songs, error } = await admin
    .from("songs")
    .select("id, title, song_key, chords")
    .not("chords", "is", null);

  if (error) {
    console.error("Erreur Supabase :", error.message);
    process.exit(1);
  }

  const results = { ok: 0, uncertain: [], tooFewChords: [], mismatchWithSongKey: [] };

  for (const song of songs) {
    const tokens = extractChordTokens(song.chords);
    const parsed = tokens.map(parseChord).filter(Boolean);

    if (parsed.length < 3) {
      results.tooFewChords.push({ title: song.title, count: parsed.length });
      continue;
    }

    const result = resolveKey(parsed);

    if (!result.confident) {
      results.uncertain.push({
        title: song.title,
        detected: result.key,
        alternatives: result.alternatives,
        song_key: song.song_key,
      });
    } else {
      results.ok++;
    }

    if (song.song_key && song.song_key !== result.key) {
      results.mismatchWithSongKey.push({
        title: song.title,
        song_key: song.song_key,
        detected: result.key,
        confident: result.confident,
      });
    }
  }

  console.log(`\n=== Résultat sur ${songs.length} chants ===\n`);
  console.log(`✓ Détection confiante : ${results.ok}`);
  console.log(`⚠ Incertains (égalité non départagée) : ${results.uncertain.length}`);
  console.log(`⚠ Trop peu d'accords (<3) : ${results.tooFewChords.length}`);
  console.log(`ℹ Écart avec song_key existant : ${results.mismatchWithSongKey.length}`);

  if (results.uncertain.length > 0) {
    console.log("\n--- Chants incertains ---");
    for (const r of results.uncertain) {
      console.log(`  "${r.title}" → détecté ${r.detected}, alternatives : ${r.alternatives.join(", ")} (song_key actuel : ${r.song_key ?? "—"})`);
    }
  }

  if (results.tooFewChords.length > 0) {
    console.log("\n--- Trop peu d'accords ---");
    for (const r of results.tooFewChords) {
      console.log(`  "${r.title}" (${r.count} accord(s) trouvé(s))`);
    }
  }
}

main();