import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Film, Pencil, Plus } from "lucide-react";
import { useStore } from "../store";
import { Empty, ReelCard, Spinner } from "../components/ui";
import CategoryEditModal from "../components/CategoryEditModal";

export default function CategoryPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { categories, reels, dataLoading, setAddReelOpen } = useStore();
  const [editing, setEditing] = useState(false);

  const category = categories.find((c) => c.id === id);
  const items = reels.filter((r) => r.categoryId === id);

  if (dataLoading) return <Spinner />;
  if (!category) {
    return (
      <div className="page">
        <Empty icon={<Film size={40} />} title="Category not found">
          <button className="btn" onClick={() => navigate("/")}>Back home</button>
        </Empty>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="cat-hero">
        {category.coverImage && <img className="bg" src={category.coverImage} alt="" />}
        <span className="tint" />
        <div className="row">
          <button className="icon-btn" onClick={() => navigate("/")} aria-label="Back">
            <ArrowLeft size={18} />
          </button>
          <button className="btn" onClick={() => setEditing(true)}>
            <Pencil size={15} /> Edit category
          </button>
        </div>
        <div>
          <h1 className="display" style={{ marginBottom: 4 }}>{category.name}</h1>
          <span className="subtle">
            {items.length} {items.length === 1 ? "reel" : "reels"}
          </span>
        </div>
      </div>

      {items.length === 0 ? (
        <Empty icon={<Film size={40} />} title="No reels yet">
          <button className="btn btn-primary" onClick={() => setAddReelOpen(true)}>
            <Plus size={17} /> Save a reel
          </button>
        </Empty>
      ) : (
        <div className="reel-grid">
          {items.map((r) => (
            <ReelCard key={r.id} reel={r} />
          ))}
        </div>
      )}

      {editing && (
        <CategoryEditModal
          category={category}
          reelCount={items.length}
          onClose={() => setEditing(false)}
          onDeleted={() => navigate("/")}
        />
      )}
    </div>
  );
}
