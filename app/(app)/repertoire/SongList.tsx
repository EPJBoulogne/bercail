"use client";

import { useState, useMemo } from "react";
import { SongViewButton } from "@/components/SongViewButton";
import { normalizeSearch } from "@/lib/normalizeSearch";
import { formatChord, type ChordDisplayMode } from "@/lib/chordDisplay";

type Song = {
  id: string;
  title: string;
  song_key: string | null;
  chords: string | null;
  lyrics: string | null;
  reference_url: string | null;
  portail_ref: number | null;
  nashville_root: string | null;
};

function SongRow({
  song,
  preferredMode,
  canEdit,
}: {
  song: Song;
  preferredMode: ChordDisplayMode;
  canEdit: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm line-clamp-2">{song.title}</p>
        {song.song_key && (
          <p className="text-xs text-gray-400 font-mono mt-0.5">{formatChord(song.song_key, preferredMode)}</p>
        )}
      </div>
      <SongViewButton
        songId={song.id}
        title={song.title}
        songKey={song.song_key}
        chords={song.chords}
        referenceUrl={song.reference_url}
        portailRef={song.portail_ref}
        nashvilleRoot={song.nashville_root}
        preferredMode={preferredMode}
        canEdit={canEdit}
      />
    </div>
  );
}

export function SongList({
  songs,
  actions,
  preferredMode = "chords",
  canEdit = false,
}: {
  songs: Song[];
  actions?: React.ReactNode;
  preferredMode?: ChordDisplayMode;
  canEdit?: boolean;
}) {
  const [search, setSearch] = useState("");

  const { titleMatches, lyricsMatches } = useMemo(() => {
    const q = normalizeSearch(search);
    if (!q) return { titleMatches: songs, lyricsMatches: [] as Song[] };

    const titleMatches = songs.filter((s) => normalizeSearch(s.title).includes(q));
    const titleMatchIds = new Set(titleMatches.map((s) => s.id));
    const lyricsMatches =
      q.trim().split(/\s+/).length >= 2
        ? songs.filter(
            (s) => !titleMatchIds.has(s.id) && s.lyrics && normalizeSearch(s.lyrics).includes(q)
          )
        : [];

    return { titleMatches, lyricsMatches };
  }, [songs, search]);

  return (
    <>
      <div className="relative w-full mb-3">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">
          ⌕
        </span>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un chant, ou une phrase des paroles…"
          className="w-full rounded-md border border-gray-300 pl-9 pr-8 py-2.5 text-sm"
        />
        {search && (
          <button
            onClick={() => setSearch("")}
            aria-label="Effacer la recherche"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            ✕
          </button>
        )}
      </div>

      {actions && <div className="flex flex-wrap gap-2 mb-4">{actions}</div>}

      <div className="bg-white border border-gray-200 rounded-lg divide-y divide-gray-100">
        {titleMatches.map((s) => (
          <SongRow key={s.id} song={s} preferredMode={preferredMode} canEdit={canEdit} />
        ))}
        {titleMatches.length === 0 && lyricsMatches.length === 0 && (
          <p className="text-sm text-gray-500 px-4 py-3">Aucun chant trouvé.</p>
        )}
      </div>

      {lyricsMatches.length > 0 && (
        <div className="mt-6">
          <p className="text-xs uppercase text-gray-400 mb-2">
            Aussi trouvé dans les paroles de…
          </p>
          <div className="bg-white border border-gray-200 rounded-lg divide-y divide-gray-100">
            {lyricsMatches.map((s) => (
              <SongRow key={s.id} song={s} preferredMode={preferredMode} canEdit={canEdit} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}
