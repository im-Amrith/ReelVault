import { useEffect, useState } from "react";
import { Link2, Plus, Sparkles } from "lucide-react";
import { useStore } from "../store";
import { createCategory, saveReel } from "../lib/db";
import { cleanInstagramUrl, fetchInstagramData, fetchThumbnail, generateSummary, type InstagramData } from "../lib/api";
import { Modal, Spinner, parseTags } from "./ui";

export default function AddReelModal({ defaultCategoryId }: { defaultCategoryId?: string }) {
  const { user, categories, setAddReelOpen, refresh, toast } = useStore();
  const close = () => setAddReelOpen(false);

  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [tags, setTags] = useState("");
  const [note, setNote] = useState("");
  const [categoryId, setCategoryId] = useState(defaultCategoryId ?? "");
  const [newCategory, setNewCategory] = useState("");

  const [fetched, setFetched] = useState<(InstagramData & { url: string }) | null>(null);
  const [fetching, setFetching] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [saving, setSaving] = useState(false);

  const cleanUrl = cleanInstagramUrl(url);
  const looksValid = /instagram\.com\//i.test(cleanUrl);

  // Fetch video, thumbnail and caption as soon as a valid link is pasted
  useEffect(() => {
    if (!looksValid || fetched?.url === cleanUrl) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setFetching(true);
      const data = await fetchInstagramData(cleanUrl);
      if (!data.thumbnailUrl) data.thumbnailUrl = await fetchThumbnail(cleanUrl);
      if (!cancelled) {
        setFetched({ ...data, url: cleanUrl });
        setFetching(false);
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [cleanUrl, looksValid, fetched?.url]);

  const addCategory = async () => {
    if (!user || !newCategory.trim()) return;
    try {
      const id = await createCategory(user.uid, newCategory.trim());
      setNewCategory("");
      await refresh();
      setCategoryId(id);
    } catch (e) {
      console.error(e);
      toast("Couldn't create the category.", "error");
    }
  };

  const summarize = async () => {
    if (!fetched?.captionText) {
      toast("No caption found on this reel to summarize.", "error");
      return;
    }
    setSummarizing(true);
    try {
      const summary = await generateSummary(fetched.captionText);
      setNote((prev) => (prev ? `${prev}\n\n${summary}` : summary));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Summary failed.", "error");
    } finally {
      setSummarizing(false);
    }
  };

  const save = async () => {
    if (!user || !title.trim() || !categoryId || !looksValid) return;
    setSaving(true);
    try {
      const data = fetched?.url === cleanUrl ? fetched : await fetchInstagramData(cleanUrl);
      const thumbnailUrl = data.thumbnailUrl || (await fetchThumbnail(cleanUrl));
      await saveReel({
        userId: user.uid,
        categoryId,
        instagramUrl: cleanUrl,
        videoUrl: data.videoUrl,
        thumbnailUrl,
        title: title.trim(),
        noteSnippet: note.trim(),
        duration: "",
        hashtags: parseTags(tags),
      });
      await refresh();
      toast("Reel saved to your vault");
      close();
    } catch (e) {
      console.error(e);
      toast("Couldn't save the reel.", "error");
    } finally {
      setSaving(false);
    }
  };

  const missing = !looksValid ? "Paste an Instagram link" : !title.trim() ? "Add a title" : !categoryId ? "Pick a category" : "";

  return (
    <Modal
      title="Save a reel"
      onClose={close}
      width={600}
      footer={
        <>
          <button className="btn" onClick={close}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving || !!missing} title={missing}>
            {saving ? "Saving…" : missing || "Save reel"}
          </button>
        </>
      }
    >
      <div className="field">
        <label htmlFor="ar-url">Instagram link</label>
        <div className="search-box" style={{ height: 50, borderRadius: 14 }}>
          <Link2 size={18} />
          <input
            id="ar-url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.instagram.com/reel/…"
            autoFocus
          />
        </div>
      </div>

      {looksValid && (fetching || fetched) && (
        <div className="preview-row">
          {fetching ? (
            <>
              <Spinner />
              <span className="subtle">Looking up the reel…</span>
            </>
          ) : (
            <>
              {fetched?.thumbnailUrl && <img src={fetched.thumbnailUrl} alt="" />}
              <span className="subtle" style={{ fontSize: 13 }}>
                {fetched?.videoUrl
                  ? "Found the video — it'll play right inside Reel Vault."
                  : "Couldn't fetch the video directly; it'll play through Instagram's embed instead."}
              </span>
            </>
          )}
        </div>
      )}

      <div className="field">
        <label htmlFor="ar-title">Title</label>
        <input id="ar-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Creamy garlic pasta" />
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
        <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
          <input
            className="input"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addCategory()}
            placeholder="New category…"
          />
          <button className="btn" onClick={addCategory} disabled={!newCategory.trim()}>
            <Plus size={16} /> Add
          </button>
        </div>
      </div>

      <div className="field">
        <label htmlFor="ar-tags">Tags (comma separated)</label>
        <input id="ar-tags" className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="dinner, quick, vegetarian" />
      </div>

      <div className="field">
        <label htmlFor="ar-note" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          Notes
          <button className="btn btn-ghost" style={{ height: 30, padding: "0 10px", color: "var(--glow)" }} onClick={summarize} disabled={summarizing || !fetched?.captionText}>
            <Sparkles size={15} /> {summarizing ? "Summarizing…" : "Summarize caption"}
          </button>
        </label>
        <textarea id="ar-note" className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ingredients, steps, ideas…" />
      </div>
    </Modal>
  );
}
