import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { useStore } from "../store";
import { deleteCategoryWithReels, updateCategory } from "../lib/db";
import { imageFileToDataUri } from "../lib/api";
import type { Category } from "../lib/types";
import { Modal } from "./ui";

export default function CategoryEditModal({
  category,
  reelCount,
  onClose,
  onDeleted,
}: {
  category: Category;
  reelCount: number;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { refresh, toast, confirm } = useStore();
  const [name, setName] = useState(category.name);
  const [cover, setCover] = useState(category.coverImage ?? "");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const pick = async (file?: File) => {
    if (!file) return;
    try {
      setCover(await imageFileToDataUri(file));
    } catch {
      toast("Couldn't use that image. Try another one.", "error");
    }
  };

  const save = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await updateCategory(category.id, { name: name.trim(), coverImage: cover });
      await refresh();
      toast("Category updated");
      onClose();
    } catch (e) {
      console.error(e);
      toast("Couldn't save the category.", "error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: "Delete category",
      message: `Delete "${category.name}" and all ${reelCount} ${reelCount === 1 ? "reel" : "reels"} in it? Reminders linked to those reels go too. This can't be undone.`,
      confirmLabel: "Delete everything",
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await deleteCategoryWithReels(category.userId, category.id);
      await refresh();
      toast(`Deleted "${category.name}"`);
      onDeleted();
    } catch (e) {
      console.error(e);
      toast("Couldn't delete the category.", "error");
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Edit category"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-danger" onClick={remove} disabled={busy}>Delete with reels</button>
          <button className="btn btn-primary" onClick={save} disabled={busy || !name.trim()}>
            {busy ? "Saving…" : "Save"}
          </button>
        </>
      }
    >
      <div className="field">
        <label htmlFor="ce-name">Name</label>
        <input id="ce-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <label>Cover image</label>
        <div
          className="cover-picker"
          role="button"
          tabIndex={0}
          onClick={() => fileRef.current?.click()}
          onKeyDown={(e) => e.key === "Enter" && fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            pick(e.dataTransfer.files[0]);
          }}
        >
          {cover ? (
            <>
              <img src={cover} alt="" />
              <span className="over"><ImagePlus size={18} /> Change cover</span>
            </>
          ) : (
            <>
              <ImagePlus size={28} />
              <span>Click or drop an image</span>
            </>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
        {cover && (
          <button className="link-btn" style={{ alignSelf: "flex-start" }} onClick={() => setCover("")}>
            Remove cover
          </button>
        )}
      </div>
    </Modal>
  );
}
