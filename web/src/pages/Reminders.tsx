import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, Check, Play, Plus } from "lucide-react";
import { useStore } from "../store";
import { getCompletedReminders, setReminderStatus } from "../lib/db";
import type { Reminder } from "../lib/types";
import { Empty, Spinner } from "../components/ui";
import AddReminderModal from "../components/AddReminderModal";

function dayLabel(d: Date): string {
  const today = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(d) - startOf(today)) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

export default function Reminders() {
  const { user, pendingReminders, reels, refresh, openReel, toast, dataLoading } = useStore();
  const [view, setView] = useState<"pending" | "completed">("pending");
  const [completed, setCompleted] = useState<Reminder[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());

  const loadCompleted = useCallback(async () => {
    if (!user) return;
    try {
      setCompleted(await getCompletedReminders(user.uid));
    } catch (e) {
      console.error(e);
      setCompleted([]);
    }
  }, [user]);

  useEffect(() => {
    if (view === "completed") loadCompleted();
  }, [view, loadCompleted]);

  const list = view === "pending" ? pendingReminders : completed;

  const groups = useMemo(() => {
    if (!list) return [];
    const now = Date.now();
    const map = new Map<string, { label: string; overdue: boolean; items: Reminder[] }>();
    for (const r of list) {
      const d = r.dueDate.toDate();
      const overdue = view === "pending" && d.getTime() < now && dayLabel(d) !== "Today";
      const label = overdue ? "Overdue" : dayLabel(d);
      if (!map.has(label)) map.set(label, { label, overdue, items: [] });
      map.get(label)!.items.push(r);
    }
    return [...map.values()];
  }, [list, view]);

  const toggle = async (r: Reminder) => {
    setBusyIds((s) => new Set(s).add(r.id));
    try {
      await setReminderStatus(r.id, r.status === "pending" ? "completed" : "pending");
      await refresh();
      if (view === "completed") await loadCompleted();
      toast(r.status === "pending" ? "Nice — marked as done" : "Moved back to pending");
    } catch (e) {
      console.error(e);
      toast("Couldn't update the reminder.", "error");
    } finally {
      setBusyIds((s) => {
        const n = new Set(s);
        n.delete(r.id);
        return n;
      });
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="display">Things to <span className="accent">try</span></h1>
        </div>
        <button className="btn btn-primary" onClick={() => setAdding(true)}>
          <Plus size={17} /> New reminder
        </button>
      </div>

      <div className="tabs" style={{ marginTop: 20 }}>
        <button className={`tab${view === "pending" ? " active" : ""}`} onClick={() => setView("pending")}>
          Pending <span className="tab-count">{pendingReminders.length}</span>
        </button>
        <button className={`tab${view === "completed" ? " active" : ""}`} onClick={() => setView("completed")}>
          Completed
        </button>
      </div>

      {dataLoading || list === null ? (
        <div style={{ marginTop: 30 }}><Spinner /></div>
      ) : list.length === 0 ? (
        <div style={{ marginTop: 28 }}>
          <Empty icon={<Bell size={40} />} title={view === "pending" ? "All caught up" : "Nothing completed yet"}>
            {view === "pending" ? "Set a reminder to come back to a reel." : "Tick off a reminder and it'll show up here."}
          </Empty>
        </div>
      ) : (
        groups.map((g) => (
          <div key={g.label} className="reminder-group">
            <h4 className={g.overdue ? "overdue" : ""}>{g.label}</h4>
            {g.items.map((r) => {
              const reel = reels.find((x) => x.id === r.reelId);
              return (
                <div key={r.id} className={`reminder${r.status === "completed" ? " done" : ""}`} style={{ opacity: busyIds.has(r.id) ? 0.5 : 1 }}>
                  <button
                    className={`check${r.status === "completed" ? " checked" : ""}`}
                    onClick={() => toggle(r)}
                    disabled={busyIds.has(r.id)}
                    aria-label={r.status === "completed" ? "Mark as pending" : "Mark as done"}
                  >
                    {r.status === "completed" && <Check size={15} strokeWidth={3} />}
                  </button>
                  <div className="r-body">
                    <div className="r-title">{r.title}</div>
                    <div className="r-meta">
                      <span>{r.dueDate.toDate().toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span>
                      {reel && <button onClick={() => openReel(reel)}><Play size={13} fill="currentColor" /> {reel.title}</button>}
                    </div>
                  </div>
                  {reel?.thumbnailUrl && <img className="r-thumb" src={reel.thumbnailUrl} alt="" />}
                </div>
              );
            })}
          </div>
        ))
      )}

      {adding && <AddReminderModal onClose={() => setAdding(false)} />}
    </div>
  );
}
