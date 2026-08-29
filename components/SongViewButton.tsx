"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { ChordProView } from "@/components/ChordProView";
import { updateReferenceUrl, updateNashvilleRoot, updateNashvilleDisplayMode } from "@/app/(app)/repertoire/actions";
import { MusicIcon, PlayIcon, PauseIcon } from "@/components/NavIcons";
import { resolveKey, extractOrderedChords } from "@/lib/nashville";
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
  chords,
  referenceUrl,
  portailRef,
  nashvilleRoot,
  preferredMode,
}: {
  songId: string;
  title: string;
  chords: string | null;
  referenceUrl: string | null;
  portailRef?: number | null;
  nashvilleRoot?: string | null;
  preferredMode?: "chords" | "nashville";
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

  const playerContainerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);

  const videoId = currentLink ? extractYoutubeId(currentLink) : null;
  const portailUrl = portailRef
    ? "https://portail.yt/accords/songs_detail.php?ref=" + portailRef
    : null;

  useEffect(() => {
    if (!open || !videoId) return;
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
  }, [open, videoId]);

  const orderedChords = chords ? extractOrderedChords(chords) : [];
  const detectedKey = orderedChords.length > 0 ? resolveKey(orderedChords) : null;
  const effectiveKey = savedRoot ?? detectedKey?.key ?? null;
  const hasNashvilleData = orderedChords.length > 0;

  if (!chords) return null;

  function togglePlay() {
    if (!playerRef.current) return;
    if (isPlaying) {
      playerRef.current.pauseVideo();
    } else {
      playerRef.current.playVideo();
    }
  }

  function saveLink() {
    const formData = new FormData();
    formData.set("songId", songId);
    formData.set("referenceUrl", linkValue.trim());
    startTransition(async () => {
      await updateReferenceUrl(formData);
      setCurrentLink(linkValue.trim() || null);
      setEditingLink(false);
    });
  }

  function handleKeyCorrection(newKey: string) {
    setSavedRoot(newKey);
    setEditingKey(false);
    const formData = new FormData();
    formData.set("songId", songId);
    formData.set("nashvilleRoot", newKey);
    startTransition(async () => {
      await updateNashvilleRoot(formData);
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
        aria-label={"Ouvrir " + title}
        title={"Ouvrir " + title}
        className="w-8 h-8 flex items-center justify-center rounded-md bg-accent-soft text-accent flex-shrink-0"
      >
        <span className="w-4 h-4 inline-block">
          <MusicIcon />
        </span>
      </button>
      {open && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-lg w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-gray-100 flex-shrink-0">
              <h2 className="font-display text-lg font-semibold truncate">{title}</h2>
              {portailUrl && (
                <a
                  href={portailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Voir sur portail.yt"
                  title="Voir sur portail.yt"
                  className="w-8 h-8 flex items-center justify-center rounded-md border border-gray-300 text-xs flex-shrink-0"
                >
                  ↗
                </a>
              )}
            </div>

            <div className="overflow-y-auto flex-1">
              <div className={expanded ? "" : "sticky top-0 z-10 bg-white border-b border-gray-100"}>
                {renderReferenceSlot()}
              </div>
              <div className="bg-gray-50 mx-5 my-4 rounded-md p-3 overflow-x-auto">
                {hasNashvilleData && (
                  <>
                    {displayMode === "nashville" && !savedRoot && detectedKey && !detectedKey.confident && (
                      <p className="text-[11px] text-warning mb-2">
                        ⚠ Tonalité incertaine — vérifiez et corrigez si besoin
                        {detectedKey.alternatives.length > 0 && ` (aussi possible : ${detectedKey.alternatives.join(", ")})`}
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
                                  <option key={k} value={k}>{k} majeur</option>
                                ))}
                              </select>
                            ) : (
                              <>
                                <span>{effectiveKey} majeur</span>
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
                  text={chords}
                  mode={hasNashvilleData ? displayMode : "chords"}
                  keyRoot={effectiveKey ?? undefined}
                />
              </div>
            </div>

            <div className="flex justify-end px-5 py-3 border-t border-gray-100 flex-shrink-0">
              <button
                onClick={() => setOpen(false)}
                className="bg-accent text-white text-sm rounded-md px-3 py-2"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}