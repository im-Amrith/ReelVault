import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Film, FileText, Play, X } from "lucide-react";
import { useStore } from "../store";
import type { Category, Reel } from "../lib/types";

// ─── Brand ───────────────────────────────────────────────────────

export function Logo({ size = 40 }: { size?: number }) {
  return <img src="/logo.svg" width={size} height={size} alt="" style={{ borderRadius: size * 0.23 }} />;
}

// Three.js is only fetched once the background mounts, keeping it out of the main bundle
const PlanetCanvas = lazy(() => import("./PlanetCanvas"));

/** Fixed background: the emerald planet and a sparse field of stars. */
export function Atmosphere() {
  const [webglFailed, setWebglFailed] = useState(false);
  const onFail = useCallback(() => setWebglFailed(true), []);
  // Slow parallax: the planet drifts a little as the page scrolls
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => ref.current?.style.setProperty("--sy", String(window.scrollY)));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="atmosphere" aria-hidden ref={ref}>
      <div className="stars" />
      {webglFailed ? (
        <div className="planet" />
      ) : (
        <Suspense fallback={null}>
          <PlanetCanvas onFail={onFail} />
        </Suspense>
      )}
    </div>
  );
}

// ─── Modal ───────────────────────────────────────────────────────

export function Modal({
  title,
  onClose,
  children,
  footer,
  width,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={width ? { maxWidth: width } : undefined} role="dialog" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog() {
  const { confirmState } = useStore();
  if (!confirmState) return null;
  const { title, message, confirmLabel = "Confirm", destructive, resolve } = confirmState;
  return (
    <Modal
      title={title}
      onClose={() => resolve(false)}
      width={440}
      footer={
        <>
          <button className="btn" onClick={() => resolve(false)}>Cancel</button>
          <button className={destructive ? "btn btn-danger" : "btn btn-primary"} onClick={() => resolve(true)} autoFocus>
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="subtle" style={{ margin: 0 }}>{message}</p>
    </Modal>
  );
}

export function Toasts() {
  const { toasts } = useStore();
  return (
    <div className="toasts" role="status">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>{t.message}</div>
      ))}
    </div>
  );
}

export function Spinner() {
  return <div className="spinner" />;
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      {icon}
      <h3>{title}</h3>
      <div>{children}</div>
    </div>
  );
}

// ─── Cards ───────────────────────────────────────────────────────

export function ReelCard({ reel }: { reel: Reel }) {
  const { openReel } = useStore();
  return (
    <button className="reel-card" onClick={() => openReel(reel)} title={reel.title}>
      <span className="placeholder-icon"><Film size={36} /></span>
      {reel.thumbnailUrl && (
        <img
          src={reel.thumbnailUrl}
          alt=""
          loading="lazy"
          style={{ position: "relative" }}
          onError={(e) => ((e.target as HTMLImageElement).style.display = "none")}
        />
      )}
      <span className="shade" />
      {reel.noteSnippet?.trim() && (
        <span className="note-flag" title="Has notes"><FileText size={14} /></span>
      )}
      <span className="play"><Play size={22} fill="currentColor" /></span>
      <span className="info">
        <span className="title">{reel.title}</span>
        {reel.hashtags?.length > 0 && (
          <span className="tags" style={{ display: "block" }}>
            {reel.hashtags.map((t) => `#${t.replace(/^#/, "")}`).join(" ")}
          </span>
        )}
      </span>
    </button>
  );
}

export function CategoryCard({ category, count, onClick }: { category: Category; count: number; onClick: () => void }) {
  return (
    <button className="category-card" onClick={onClick}>
      {category.coverImage ? (
        <>
          <img className="cover" src={category.coverImage} alt="" loading="lazy" />
          <span className="shade" />
        </>
      ) : (
        <span className="card-glow" />
      )}
      <span className="count-big">{count}</span>
      <span>
        <span className="cat-name" style={{ display: "block" }}>{category.name}</span>
        <span className="cat-meta" style={{ display: "block" }}>
          {count} {count === 1 ? "reel" : "reels"}
        </span>
      </span>
    </button>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────

export function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) seconds = 0;
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function parseTags(input: string): string[] {
  return input
    .split(",")
    .map((t) => t.trim().replace(/^#/, ""))
    .filter(Boolean);
}
