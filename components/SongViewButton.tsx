"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { ChordProView } from "@/components/ChordProView";
import { formatAccidentals } from "@/lib/chordpro";
import {
  updateReferenceUrl,
  updateNashvilleRoot,
  updateNashvilleDisplayMode,
  updateSong,
} from "@/app/(app)/repertoire/actions";
import { MusicIcon, PlayIcon, PauseIcon } from "@/components/NavIcons";
import { OverflowMenu } from "@/components/OverflowMenu";
import { resolveKey, extractOrderedChords, findUnknownChords } from "@/lib/nashville";
import { useCloseOnBack } from "@/lib/useCloseOnBack";

function extractYoutubeId(url: string): string | null {
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

function loadYouTubeApi(): Promise<void> {
  return new Promise((resolve) => {
    if ((window as any).YT && (window as any).YT.Player) {
      resolve();
      return;
    }
    const previous = (window as any).onYouTubeIframeAPIReady;
    (window as any).onYouTubeIframeAPIReady = () => {
      if (previous) previous();
      resolve();
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.body.appendChild(tag);
    }
  });
}

export function SongViewButton({
  songId,
  title,
  songKey,
  chords,
  referenceUrl,
  portailRef,
  nashvilleRoot,
  preferredMode,
  canEdit = false,
}: {
  songId: string;
  title: string;
  songKey?: string | null;
  chords: string | null;
  referenceUrl: string | null;
  portailRef?: number | null;
  nashvilleRoot?: string | null;
  preferredMode?: "chords" | "nashville";
  canEdit?: boolean;
}) {
  const [open, setOpen] = useState(false);
  useCloseOnBack(open, () => setOpen(false));
  const [expanded, setExpanded] = useState(false);
  const [editingLink, setEditingLink] = useState(false);
  const [linkValue, setLinkValue] = useState(referenceUrl ?? "");
  const [currentLink, setCurrentLink] = useState(referenceUrl);
  const [pending, startTransition] = useTransition();
  const [isPlaying, setIsPlaying] = useState(false);

  const [displayMode, setDisplayMode] = useState<"chords" | "nashville">(preferredMode ?? "chords");
  const [editingKey, setEditingKey] = useState(false);
  const [savedRoot, setSavedRoot] = useState(nashvilleRoot ?? null);

  // Copies locales du chant, mises à jour après un enregistrement réussi
  // pour que la modale reflète la modification sans attendre un
  // rafraîchissement serveur — même principe que currentLink.
  const [currentTitle, setCurrentTitle] = useState(title);
  const [currentKey, setCurrentKey] = useState(songKey ?? null);
  const [currentChords, setCurrentChords] = useState(chords ?? "");

  const [editMode, setEditMode] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formKey, setFormKey] = useState("");
  const [formChords, setFormChords] = useState("");
  const [formLink, setFormLink] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const playerContainerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);

  const videoId = currentLink ? extractYoutubeId(currentLink) : null;
  const portailUrl = portailRef
    ? "https://portail.yt/accords/songs_detail.php?ref=" + portailRef
    : null;
  const isEditable = canEdit && !portailRef;

  useEffect(() => {
    if (!open || !videoId || editMode) return;
    let cancelled = false;

    loadYouTubeApi().then(() => {
      if (cancelled || !playerContainerRef.current) return;
      playerRef.current = new (window as any).YT.Player(playerContainerRef.current, {
        videoId,
        playerVars: { playsinline: 1 },
        events: {
          onStateChange: (e: any) => {
            setIsPlaying(e.data === 1);
          },
        },
      });
    });

    return () => {
      cancelled = true;
      if (playerRef.current && playerRef.current.destroy) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
      setIsPlaying(false);
    };
  }, [open, videoId, editMode]);

  const orderedChords = currentChords ? extractOrderedChords(currentChords) : [];
  const detectedKey = orderedChords.length > 0 ? resolveKey(orderedChords) : null;
  const effectiveKey = savedRoot ?? detectedKey?.key ?? null;
  const hasNashvilleData = orderedChords.length > 0;
  const unknownChords = currentChords ? findUnknownChords(currentChords) : [];
  const formUnknownChords = editMode ? findUnknownChords(formChords) : [];

  if (!chords) return null;

  function togglePlay() {
    if (!playerRef.current) return;
    if (isPlaying) {
      playerRef.current.pauseVideo();
    } else {
      playerRef.current.playVideo();
    }
  }

  function closeModal() {
    setOpen(false);
    setEditMode(false);
    setActionError(null);
  }

  function startEditing() {
    setFormTitle(currentTitle);
    setFormKey(currentKey ?? "");
    setFormChords(currentChords);
    setFormLink(currentLink ?? "");
    setActionError(null);
    setEditingLink(false);
    setEditingKey(false);
    setEditMode(true);
  }

  function saveSong() {
    setActionError(null);
    const formData = new FormData();
    formData.set("songId", songId);
    formData.set("title", formTitle);
    formData.set("songKey", formKey);
    formData.set("chords", formChords);
    formData.set("referenceUrl", formLink);
    startTransition(async () => {
      const result = await updateSong(formData);
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      setCurrentTitle(formTitle.trim());
      setCurrentKey(formKey.trim() || null);
      setCurrentChords(formChords.trim());
      setCurrentLink(formLink.trim() || null);
      setLinkValue(formLink.trim());
      setEditMode(false);
    });
  }

  function saveLink() {
    setActionError(null);
    const formData = new FormData();
    formData.set("songId", songId);
    formData.set("referenceUrl", linkValue.trim());
    startTransition(async () => {
      const result = await updateReferenceUrl(formData);
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      setCurrentLink(linkValue.trim() || null);
      setEditingLink(false);
    });
  }

  function handleKeyCorrection(newKey: string) {
    const previous = savedRoot;
    setSavedRoot(newKey);
    setEditingKey(false);
    setActionError(null);
    const formData = new FormData();
    formData.set("songId", songId);
    formData.set("nashvilleRoot", newKey);
    startTransition(async () => {
      const result = await updateNashvilleRoot(formData);
      if (!result.ok) {
        // L'affichage avait déjà basculé sur la nouvelle tonalité :
        // on revient en arrière plutôt que de laisser croire que la
        // correction est enregistrée.
        setSavedRoot(previous);
        setActionError(result.error);
      }
    });
  }

  function handleModeChange(mode: "chords" | "nashville") {
    setDisplayMode(mode);
    const formData = new FormData();
    formData.set("mode", mode);
    startTransition(async () => {
      await updateNashvilleDisplayMode(formData);
    });
  }

  function renderReferenceSlot() {
    if (editingLink) {
      return (
        <div className="flex items-center gap-2 px-3 py-2">
          <input
            autoFocus
            value={linkValue}
            onChange={(e) => setLinkValue(e.target.value)}
            placeholder="https://youtube.com/watch?v=…"
            className="flex-1 rounded-md border border-gray-300 px-2.5 py-1.5 text-sm"
          />
          <button
            onClick={saveLink}
            disabled={pending}
            className="text-xs bg-accent text-white rounded-md px-2.5 py-1.5 disabled:opacity-60"
          >
            OK
          </button>
        </div>
      );
    }

    if (!currentLink) {
      return (
        <div className="px-3 py-2">
          <button
            onClick={() => setEditingLink(true)}
            className="text-xs text-accent underline"
          >
            + Ajouter un lien de référence
          </button>
        </div>
      );
    }

    if (!videoId) {
      return (
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <a
            href={currentLink}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs border border-gray-300 rounded-md px-2.5 py-1.5"
          >
            Ouvrir le lien ↗
          </a>
          <button
            onClick={() => {
              setLinkValue(currentLink);
              setEditingLink(true);
            }}
            className="text-xs text-gray-500 underline"
          >
            Modifier
          </button>
        </div>
      );
    }

    return (
      <div className="px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            onClick={togglePlay}
            aria-label={isPlaying ? "Mettre en pause" : "Lire"}
            className="w-9 h-9 rounded-md bg-black text-white flex items-center justify-center flex-shrink-0"
          >
            <span className="w-4 h-4">
              {isPlaying ? <PauseIcon /> : <PlayIcon />}
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-gray-500 m-0">Vidéo de référence</p>
            <p className="text-xs text-gray-400 m-0">
              {isPlaying ? "En cours" : "En pause"}
            </p>
          </div>
          <button
            onClick={() => setExpanded((v) => !v)}
            className="text-xs border border-gray-300 rounded-md px-2.5 py-1.5 flex-shrink-0"
          >
            {expanded ? "Reduire" : "Voir"}
          </button>
          <button
            onClick={() => {
              setLinkValue(currentLink);
              setEditingLink(true);
            }}
            className="text-xs text-gray-500 underline flex-shrink-0"
          >
            Modifier
          </button>
        </div>

        <div
          className={
            expanded
              ? "aspect-video rounded-md overflow-hidden bg-black mt-2"
              : "w-0 h-0 overflow-hidden"
          }
        >
          <div ref={playerContainerRef} className="w-full h-full" />
        </div>
      </div>
    );
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label={"Ouvrir " + currentTitle}
        title={"Ouvrir " + currentTitle}
        className="w-8 h-8 flex items-center justify-center rounded-md bg-accent-soft text-accent flex-shrink-0"
      >
        <span className="w-4 h-4 inline-block">
          <MusicIcon />
        </span>
      </button>
      {open && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
          // En édition, un clic à côté ne ferme pas : il ferait perdre
          // la saisie en cours sans avertissement.
          onClick={() => !editMode && closeModal()}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-lg w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            {/* relative z-20 : le menu ⋯ est en z-10, comme la barre
                sticky du lien juste en dessous. À égalité, c'est le
                dernier élément du document qui passe devant, donc le
                menu se retrouvait masqué. L'en-tête prend un niveau
                au-dessus du corps pour que son menu reste visible. */}
            <div className="relative z-20 flex items-center justify-between gap-2 px-5 py-4 border-b border-gray-100 flex-shrink-0">
              <h2 className="font-display text-lg font-semibold truncate">
                {editMode ? "Modifier le chant" : currentTitle}
              </h2>
              {!editMode && (
                <div className="flex items-center gap-2 flex-shrink-0">
                  {portailUrl && (
                    <a
                      href={portailUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Voir sur portail.yt"
                      title="Voir sur portail.yt"
                      className="w-8 h-8 flex items-center justify-center rounded-md border border-gray-300 text-xs"
                    >
                      ↗
                    </a>
                  )}
                  {isEditable && (
                    <OverflowMenu
                      items={[{ label: "Modifier le chant", onClick: startEditing }]}
                    />
                  )}
                </div>
              )}
            </div>

            {editMode ? (
              <>
                <div className="overflow-y-auto flex-1 px-5 py-4 flex flex-col gap-3">
                  <div>
                    <label className="block text-xs uppercase text-gray-500 mb-1">
                      Titre <span className="text-danger">*</span>
                    </label>
                    <input
                      autoFocus
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="flex gap-3">
                    <div className="w-28">
                      <label className="block text-xs uppercase text-gray-500 mb-1">
                        Tonalité
                      </label>
                      <input
                        value={formKey}
                        onChange={(e) => setFormKey(e.target.value)}
                        placeholder="G"
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-mono"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <label className="block text-xs uppercase text-gray-500 mb-1">
                        Lien de référence
                      </label>
                      <input
                        value={formLink}
                        onChange={(e) => setFormLink(e.target.value)}
                        placeholder="https://youtube.com/watch?v=…"
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col min-h-0">
                    <label className="block text-xs uppercase text-gray-500 mb-1">
                      Accords et paroles
                    </label>
                    <textarea
                      value={formChords}
                      onChange={(e) => setFormChords(e.target.value)}
                      rows={12}
                      spellCheck={false}
                      className="w-full flex-1 rounded-md border border-gray-300 px-3 py-2 text-xs font-mono leading-relaxed"
                    />
                    {formUnknownChords.length > 0 && (
                      <p className="text-[11px] text-warning mt-1.5">
                        ⚠ {formUnknownChords.length} accord
                        {formUnknownChords.length > 1 ? "s" : ""} non reconnu
                        {formUnknownChords.length > 1 ? "s" : ""} :{" "}
                        <span className="font-mono">{formUnknownChords.join(", ")}</span>.
                        {" "}Ils s&apos;afficheront tels quels et ne seront pas transposés
                        en Nashville.
                      </p>
                    )}
                    <p className="text-[11px] text-gray-400 mt-1">
                      Format ChordPro : l&apos;accord entre crochets juste avant la
                      syllabe qu&apos;il accompagne, par exemple [G]Jésus est [C]Seigneur.
                    </p>
                  </div>

                  {actionError && <p className="text-sm text-danger">{actionError}</p>}
                </div>

                <div className="flex gap-2 px-5 py-3 border-t border-gray-100 flex-shrink-0">
                  <button
                    onClick={saveSong}
                    disabled={pending}
                    className="bg-accent text-white text-sm rounded-md px-3 py-2 disabled:opacity-60"
                  >
                    {pending ? "Enregistrement…" : "Enregistrer"}
                  </button>
                  <button
                    onClick={() => {
                      setEditMode(false);
                      setActionError(null);
                    }}
                    disabled={pending}
                    className="text-sm border border-gray-300 rounded-md px-3 py-2 disabled:opacity-60"
                  >
                    Annuler
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="overflow-y-auto flex-1">
                  <div className={expanded ? "" : "sticky top-0 z-10 bg-white border-b border-gray-100"}>
                    {renderReferenceSlot()}
                  </div>
                  {actionError && (
                    <p className="text-sm text-danger px-5 pt-2">{actionError}</p>
                  )}
                  <div className="bg-gray-50 mx-5 my-4 rounded-md p-3 overflow-x-auto">
                    {hasNashvilleData && (
                      <>
                        {displayMode === "nashville" && unknownChords.length > 0 && (
                          <p className="text-[11px] text-warning mb-2">
                            ⚠ {unknownChords.length} accord
                            {unknownChords.length > 1 ? "s" : ""} non transposé
                            {unknownChords.length > 1 ? "s" : ""} :{" "}
                            <span className="font-mono">{unknownChords.join(", ")}</span>
                          </p>
                        )}
                        {displayMode === "nashville" && !savedRoot && detectedKey && !detectedKey.confident && (
                          <p className="text-[11px] text-warning mb-2">
                            ⚠ Tonalité incertaine — vérifiez et corrigez si besoin
                            {detectedKey.alternatives.length > 0 && ` (aussi possible : ${detectedKey.alternatives.map(formatAccidentals).join(", ")})`}
                          </p>
                        )}
                        <div className="flex items-center justify-between mb-2">
                          <div className="text-[11px] text-accent flex items-center gap-1">
                            {displayMode === "nashville" && effectiveKey && (
                              <>
                                {editingKey ? (
                                  <select
                                    autoFocus
                                    defaultValue={effectiveKey}
                                    onChange={(e) => handleKeyCorrection(e.target.value)}
                                    onBlur={() => setEditingKey(false)}
                                    className="text-[11px] border border-gray-300 rounded px-1 py-0.5"
                                  >
                                    {["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].map((k) => (
                                      <option key={k} value={k}>{formatAccidentals(k)} majeur</option>
                                    ))}
                                  </select>
                                ) : (
                                  <>
                                    <span>{formatAccidentals(effectiveKey)} majeur</span>
                                    <button onClick={() => setEditingKey(true)} className="underline">✎</button>
                                  </>
                                )}
                              </>
                            )}
                          </div>
                          <span className="inline-flex border border-gray-300 rounded-md overflow-hidden text-[11px]">
                            <button
                              onClick={() => handleModeChange("chords")}
                              className={`px-2.5 py-1 ${displayMode === "chords" ? "bg-accent text-white" : "text-gray-600"}`}
                            >
                              Accords
                            </button>
                            <button
                              onClick={() => handleModeChange("nashville")}
                              className={`px-2.5 py-1 ${displayMode === "nashville" ? "bg-accent text-white" : "text-gray-600"}`}
                            >
                              Nashville
                            </button>
                          </span>
                        </div>
                      </>
                    )}
                    <ChordProView
                      text={currentChords}
                      mode={hasNashvilleData ? displayMode : "chords"}
                      keyRoot={effectiveKey ?? undefined}
                      unknownChords={unknownChords}
                    />
                  </div>
                  {portailRef && (
                    <p className="text-[11px] text-gray-400 px-5 pb-4">
                      Synchronisé depuis portail.yt — les paroles et les accords se
                      modifient sur le portail.
                    </p>
                  )}
                </div>

                <div className="flex justify-end px-5 py-3 border-t border-gray-100 flex-shrink-0">
                  <button
                    onClick={closeModal}
                    className="bg-accent text-white text-sm rounded-md px-3 py-2"
                  >
                    Fermer
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
