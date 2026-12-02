import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  ExternalLink,
  FileText,
  Maximize,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useStore } from "../store";
import { deleteReel, updateReel } from "../lib/db";
import { fetchInstagramData, getEmbedUrl } from "../lib/api";
import type { Reel } from "../lib/types";
import { Modal, Spinner, formatTime, parseTags } from "./ui";
import AddReminderModal from "./AddReminderModal";

// "video" = our player, "resolving" = fetching a fresh link,
// "embed" = Instagram's own embed, "unavailable" = nothing playable
type Mode = "video" | "resolving" | "embed" | "unavailable";

const SPEEDS = [1, 1.5, 2, 0.5];
// A link that hasn't produced a frame by now is treated as dead
const LOAD_TIMEOUT_MS = 10000;

export default function Player() {
  const { activeReel } = useStore();
  if (!activeReel) return null;
  // key: a fresh player per reel
  return <PlayerInner key={activeReel.id} reel={activeReel} />;
}

function PlayerInner({ reel }: { reel: Reel }) {
  const { closeReel, patchReel, categories, confirm, toast, refresh } = useStore();
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const refreshed = useRef(false);

  const [mode, setMode] = useState<Mode>(reel.videoUrl ? "video" : "resolving");
  const [src, setSrc] = useState(reel.videoUrl);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [flash, setFlash] = useState<"play" | "pause" | null>(null);

  const [titleExpanded, setTitleExpanded] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [reminding, setReminding] = useState(false);

  const embedUrl = getEmbedUrl(reel.instagramUrl);
  const category = categories.find((c) => c.id === reel.categoryId);

  // ── Link recovery: Instagram CDN links expire ─────────────────
  const handleDeadLink = useCallback(async () => {
    if (refreshed.current) {
      setMode(embedUrl ? "embed" : "unavailable");
      return;
    }
    refreshed.current = true;
    setMode("resolving");
    const data = reel.instagramUrl ? await fetchInstagramData(reel.instagramUrl) : null;
    if (data?.videoUrl) {
      setSrc(data.videoUrl);
      setMode("video");
      const updates: Partial<Reel> = { videoUrl: data.videoUrl };
      if (data.thumbnailUrl) updates.thumbnailUrl = data.thumbnailUrl;
      patchReel(reel.id, updates);
      updateReel(reel.id, updates).catch((e) => console.warn("Couldn't save refreshed link:", e));
    } else {
      setMode(embedUrl ? "embed" : "unavailable");
    }
  }, [embedUrl, patchReel, reel.id, reel.instagramUrl]);

  useEffect(() => {
    if (mode === "resolving" && !refreshed.current) handleDeadLink();
  }, [mode, handleDeadLink]);

  useEffect(() => {
    if (mode !== "video") return;
    const t = setTimeout(() => {
      if ((videoRef.current?.readyState ?? 0) < 2) handleDeadLink();
    }, LOAD_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [mode, src, handleDeadLink]);

  // ── Playback controls ─────────────────────────────────────────
  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
      setFlash("play");
    } else {
      v.pause();
      setFlash("pause");
    }
  }, []);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 600);
    return () => clearTimeout(t);
  }, [flash]);

  const seekBy = (delta: number) => {
    const v = videoRef.current;
    if (v) v.currentTime = Math.min(Math.max(v.currentTime + delta, 0), v.duration || 0);
  };

  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else stageRef.current?.requestFullscreen?.();
  };

  // Keyboard shortcuts (ignored while typing or when a dialog is open)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (editing || reminding) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      switch (e.key) {
        case "Escape":
          if (!document.fullscreenElement) closeReel();
          break;
        case " ":
        case "k":
          e.preventDefault();
          togglePlay();
          break;
        case "ArrowRight":
          seekBy(5);
          break;
        case "ArrowLeft":
          seekBy(-5);
          break;
        case "m":
          toggleMute();
          break;
        case "f":
          fullscreen();
          break;
        case "n":
          setNotesOpen((o) => !o);
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, reminding, closeReel, togglePlay]);

  // Lock page scroll behind the player
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const handleDelete = async () => {
    const ok = await confirm({
      title: "Delete reel",
      message: `Permanently delete "${reel.title}"? This can't be undone.`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteReel(reel.id);
      setEditing(false);
      closeReel();
      toast("Reel deleted");
      refresh();
    } catch (e) {
      console.error(e);
      toast("Couldn't delete the reel.", "error");
    }
  };

  const progress = duration ? (time / duration) * 100 : 0;

  return (
    <div className="overlay player-overlay" onMouseDown={(e) => e.target === e.currentTarget && closeReel()}>
      <div className="player" role="dialog" aria-label={reel.title}>
        {/* ── Stage ─────────────────────────────────────────── */}
        <div ref={stageRef} className={`stage${playing ? "" : " paused"}`}>
          {mode === "video" && (
            <>
              <video
                ref={videoRef}
                src={src}
                autoPlay
                loop
                playsInline
                onClick={togglePlay}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
                onError={() => handleDeadLink()}
              />
              {flash && (
                <span className="center-icon">
                  {flash === "play" ? <Play size={34} fill="currentColor" /> : <Pause size={34} fill="currentColor" />}
                </span>
              )}
              <div className="controls">
                <div className="seek">
                  <span>{formatTime(time)}</span>
                  <input
                    type="range"
                    min={0}
                    max={duration || 0}
                    step={0.05}
                    value={time}
                    style={{ "--p": `${progress}%` } as React.CSSProperties}
                    onChange={(e) => {
                      const t = Number(e.target.value);
                      setTime(t);
                      if (videoRef.current) videoRef.current.currentTime = t;
                    }}
                    aria-label="Seek"
                  />
                  <span>{formatTime(duration)}</span>
                </div>
                <div className="ctrl-row">
                  <button onClick={togglePlay} aria-label={playing ? "Pause" : "Play"}>
                    {playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
                  </button>
                  <button onClick={() => seekBy(-5)} aria-label="Back 5 seconds"><RotateCcw size={18} /></button>
                  <button onClick={() => seekBy(5)} aria-label="Forward 5 seconds"><RotateCw size={18} /></button>
                  <button onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"}>
                    {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
                  </button>
                  <span className="spacer" />
                  <button className="speed" onClick={cycleSpeed} aria-label="Playback speed">{speed}×</button>
                  <button onClick={fullscreen} aria-label="Fullscreen"><Maximize size={18} /></button>
                </div>
              </div>
            </>
          )}

          {mode === "resolving" && (
            <div className="stage-msg">
              {reel.thumbnailUrl && <img className="bg" src={reel.thumbnailUrl} alt="" />}
              <Spinner />
              <span>Finding a fresh copy of this reel…</span>
            </div>
          )}

          {mode === "embed" && embedUrl && (
            <iframe src={embedUrl} title={reel.title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
          )}

          {mode === "unavailable" && (
            <div className="stage-msg">
              {reel.thumbnailUrl && <img className="bg" src={reel.thumbnailUrl} alt="" />}
              <h3>Can't play this reel here</h3>
              <span>Instagram doesn't allow it to play outside its app.</span>
              {reel.instagramUrl && (
                <a className="btn btn-primary" href={reel.instagramUrl} target="_blank" rel="noreferrer">
                  <ExternalLink size={16} /> Watch on Instagram
                </a>
              )}
            </div>
          )}
        </div>

        {/* ── Side panel ────────────────────────────────────── */}
        <aside className="side">
          <div className="side-head">
            <span className="pill">{category?.name ?? "Reel"}</span>
            <button className="icon-btn" onClick={closeReel} aria-label="Close player">
              <X size={18} />
            </button>
          </div>
          <div className="side-body">
            <button className="reel-title-btn" onClick={() => setTitleExpanded((v) => !v)} title="Show full title">
              <h2 className={`reel-title${titleExpanded ? " expanded" : ""}`}>{reel.title}</h2>
            </button>
            {reel.hashtags?.length > 0 && (
              <div className="reel-tags">
                {reel.hashtags.map((t) => (
                  <span key={t}>#{t.replace(/^#/, "")}</span>
                ))}
              </div>
            )}

            <div className="side-actions">
              <button
                className={`icon-btn${notesOpen ? " on" : ""}`}
                onClick={() => setNotesOpen((o) => !o)}
                title="Notes (N)"
                aria-label="Show notes"
              >
                <FileText size={18} />
              </button>
              <button className="icon-btn" onClick={() => setEditing(true)} title="Edit" aria-label="Edit reel">
                <Pencil size={17} />
              </button>
              <button className="icon-btn" onClick={() => setReminding(true)} title="Remind me" aria-label="Set a reminder">
                <Bell size={17} />
              </button>
              {reel.instagramUrl && (
                <a className="btn" href={reel.instagramUrl} target="_blank" rel="noreferrer" style={{ height: 42 }}>
                  <ExternalLink size={16} /> Instagram
                </a>
              )}
            </div>

            {mode === "embed" && (
              <p className="subtle" style={{ fontSize: 13 }}>
                Playing through Instagram's embed because the direct video link expired. Some reels can only be
                watched on Instagram.
              </p>
            )}

            {notesOpen && (
              <div className="note-box">
                <h5>Notes</h5>
                {reel.noteSnippet?.trim() ? (
                  reel.noteSnippet
                ) : (
                  <span className="subtle">
                    No notes yet.{" "}
                    <button className="link-btn" onClick={() => setEditing(true)}>Add one</button>
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="kbd-hint">
            <span><kbd>Space</kbd> play</span>
            <span><kbd>←</kbd> <kbd>→</kbd> 5s</span>
            <span><kbd>M</kbd> mute</span>
            <span><kbd>F</kbd> fullscreen</span>
            <span><kbd>N</kbd> notes</span>
            <span><kbd>Esc</kbd> close</span>
          </div>
        </aside>
      </div>

      {editing && <EditReelModal reel={reel} onClose={() => setEditing(false)} onDelete={handleDelete} />}
      {reminding && (
        <AddReminderModal
          initialReelId={reel.id}
          initialTitle={`Watch: ${reel.title}`}
          onClose={() => setReminding(false)}
        />
      )}
    </div>
  );
}

function EditReelModal({ reel, onClose, onDelete }: { reel: Reel; onClose: () => void; onDelete: () => void }) {
  const { categories, patchReel, toast, refresh } = useStore();
  const [title, setTitle] = useState(reel.title);
  const [tags, setTags] = useState(reel.hashtags?.join(", ") ?? "");
  const [categoryId, setCategoryId] = useState(reel.categoryId);
  const [note, setNote] = useState(reel.noteSnippet ?? "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!title.trim()) return;
    setSaving(true);
    const updates: Partial<Reel> = { title: title.trim(), hashtags: parseTags(tags), categoryId, noteSnippet: note.trim() };
    try {
      await updateReel(reel.id, updates);
      patchReel(reel.id, updates);
      if (categoryId !== reel.categoryId) refresh();
      toast("Changes saved");
      onClose();
    } catch (e) {
      console.error(e);
      toast("Couldn't save changes.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Edit reel"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-danger" onClick={onDelete}>Delete reel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving || !title.trim()}>
            {saving ? "Saving…" : "Save changes"}
          </button>
        </>
      }
    >
      <div className="field">
        <label htmlFor="er-title">Title</label>
        <input id="er-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="er-tags">Tags (comma separated)</label>
        <input id="er-tags" className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="gym, workout, tips" />
      </div>
      <div className="field">
        <label>Category</label>
        <div className="chips">
          {categories.map((c) => (
            <button key={c.id} className={`chip${c.id === categoryId ? " active" : ""}`} onClick={() => setCategoryId(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label htmlFor="er-note">Notes</label>
        <textarea id="er-note" className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add your notes here…" />
      </div>
    </Modal>
  );
}
