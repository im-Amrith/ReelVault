import { useMemo, useState } from "react";
import { Search as SearchIcon, X } from "lucide-react";
import { useStore } from "../store";
import { Empty, ReelCard, Spinner } from "../components/ui";

export default function Search() {
  const { reels, categories, dataLoading } = useStore();
  const [q, setQ] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);

  // Most-used tags first
  const tags = useMemo(() => {
    const counts = new Map<string, number>();
    reels.forEach((r) => r.hashtags?.forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1)));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 16).map(([t]) => t);
  }, [reels]);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return reels.filter((r) => {
      const matchesText =
        !needle ||
        r.title.toLowerCase().includes(needle) ||
        r.noteSnippet?.toLowerCase().includes(needle) ||
        r.hashtags?.some((t) => t.toLowerCase().includes(needle));
      return matchesText && (!tag || r.hashtags?.includes(tag)) && (!categoryId || r.categoryId === categoryId);
    });
  }, [reels, q, tag, categoryId]);

  return (
    <div className="page">
      <h1 className="display">Find a <span className="accent">reel</span></h1>

      <div className="search-box" style={{ marginTop: 22 }}>
        <SearchIcon size={20} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles, notes and tags…" autoFocus />
        {q && (
          <button className="icon-btn btn-ghost" style={{ width: 32, height: 32 }} onClick={() => setQ("")} aria-label="Clear">
            <X size={16} />
          </button>
        )}
      </div>

      <div className="chips" style={{ marginTop: 16 }}>
        {categories.map((c) => (
          <button
            key={c.id}
            className={`chip${categoryId === c.id ? " active" : ""}`}
            onClick={() => setCategoryId(categoryId === c.id ? null : c.id)}
          >
            {c.name}
          </button>
        ))}
      </div>
      {tags.length > 0 && (
        <div className="chips" style={{ marginTop: 10 }}>
          {tags.map((t) => (
            <button key={t} className={`chip${tag === t ? " active" : ""}`} onClick={() => setTag(tag === t ? null : t)}>
              #{t.replace(/^#/, "")}
            </button>
          ))}
        </div>
      )}

      <div className="section-head">
        <h2 className="section-title">
          {results.length} {results.length === 1 ? "result" : "results"}
        </h2>
      </div>

      {dataLoading ? (
        <Spinner />
      ) : results.length === 0 ? (
        <Empty icon={<SearchIcon size={40} />} title="Nothing here">
          Try a different word, tag or category.
        </Empty>
      ) : (
        <div className="reel-grid">
          {results.map((r) => (
            <ReelCard key={r.id} reel={r} />
          ))}
        </div>
      )}
    </div>
  );
}
