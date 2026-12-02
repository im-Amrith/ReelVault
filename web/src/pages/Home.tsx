import { useNavigate } from "react-router-dom";
import { Bell, Bookmark, FileText, FolderPlus, LayoutGrid, Search, Settings } from "lucide-react";
import { useStore } from "../store";
import { CategoryCard, Empty, ReelCard, Spinner } from "../components/ui";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "Still up";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export default function Home() {
  const { user, categories, reels, pendingReminders, dataLoading, reelCount, setAddReelOpen } = useStore();
  const navigate = useNavigate();
  const firstName = user?.displayName?.split(" ")[0] || "there";

  const now = Date.now();
  const dueSoon = pendingReminders.filter((r) => r.dueDate?.toMillis() < now + 24 * 3600 * 1000).slice(0, 3);
  const notes = reels.filter((r) => r.noteSnippet?.trim()).length;

  return (
    <div className="page">
      <div className="home-head">
        <div>
          <h1 className="display">
            {greeting()}, <span className="accent">{firstName}</span>
          </h1>
          <p className="subtle" style={{ margin: 0 }}>Let's get things done today.</p>
        </div>
        <div className="home-tools">
          <button className="icon-btn" onClick={() => navigate("/search")} aria-label="Search">
            <Search size={19} />
          </button>
          <button className="icon-btn" onClick={() => navigate("/settings")} aria-label="Settings">
            <Settings size={19} />
          </button>
        </div>
      </div>

      {!dataLoading && (
        <div className="stats">
          <div className="stat"><span className="stat-ic"><Bookmark size={19} /></span><div><b>{reels.length}</b><span>reels saved</span></div></div>
          <div className="stat"><span className="stat-ic"><LayoutGrid size={19} /></span><div><b>{categories.length}</b><span>categories</span></div></div>
          <div className="stat"><span className="stat-ic"><FileText size={19} /></span><div><b>{notes}</b><span>with notes</span></div></div>
          <div className="stat"><span className="stat-ic"><Bell size={19} /></span><div><b>{pendingReminders.length}</b><span>active reminders</span></div></div>
        </div>
      )}

      {dueSoon.length > 0 && (
        <>
          <div className="section-head">
            <h2 className="section-title">Due soon</h2>
            <button className="btn btn-ghost" style={{ color: "var(--glow)" }} onClick={() => navigate("/reminders")}>
              See all
            </button>
          </div>
          {dueSoon.map((r) => {
            const d = r.dueDate.toDate();
            const overdue = d.getTime() < now;
            return (
              <div key={r.id} className="reminder">
                <Bell size={18} color={overdue ? "#ffb86b" : "var(--glow)"} />
                <div className="r-body">
                  <div className="r-title">{r.title}</div>
                  <div className="r-meta">
                    {overdue && <span className="late">Overdue</span>}
                    <span>{d.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </>
      )}

      <div className="section-head">
        <h2 className="section-title">Your categories</h2>
      </div>
      {dataLoading ? (
        <Spinner />
      ) : categories.length === 0 ? (
        <Empty icon={<Bookmark size={40} />} title="Your vault is empty">
          <p>Save your first reel to start a category.</p>
          <button className="btn btn-primary" onClick={() => setAddReelOpen(true)}>
            <FolderPlus size={17} /> Save a reel
          </button>
        </Empty>
      ) : (
        <div className="category-grid">
          {categories.map((c) => (
            <CategoryCard key={c.id} category={c} count={reelCount(c.id)} onClick={() => navigate(`/category/${c.id}`)} />
          ))}
        </div>
      )}

      {reels.length > 0 && (
        <>
          <div className="section-head">
            <h2 className="section-title">Recently saved</h2>
            <button className="btn btn-ghost" style={{ color: "var(--glow)" }} onClick={() => navigate("/search")}>
              Browse all
            </button>
          </div>
          <div className="reel-grid">
            {reels.slice(0, 6).map((r) => (
              <ReelCard key={r.id} reel={r} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
