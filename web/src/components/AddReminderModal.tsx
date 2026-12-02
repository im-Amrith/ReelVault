import { useState } from "react";
import { useStore } from "../store";
import { saveReminder } from "../lib/db";
import { Modal } from "./ui";

/** Value for <input type="datetime-local"> in local time. */
function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function tomorrowMorning(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d;
}

export default function AddReminderModal({
  onClose,
  initialReelId = "",
  initialTitle = "",
}: {
  onClose: () => void;
  initialReelId?: string;
  initialTitle?: string;
}) {
  const { user, reels, refresh, toast } = useStore();
  const [title, setTitle] = useState(initialTitle);
  const [due, setDue] = useState(toLocalInput(tomorrowMorning()));
  const [reelId, setReelId] = useState(initialReelId);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!user || !title.trim() || !due) return;
    setSaving(true);
    try {
      await saveReminder(user.uid, title.trim(), new Date(due), reelId || null);
      await refresh();
      toast("Reminder set");
      onClose();
    } catch (e) {
      console.error(e);
      toast("Couldn't save the reminder.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="New reminder"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving || !title.trim() || !due}>
            {saving ? "Saving…" : "Set reminder"}
          </button>
        </>
      }
    >
      <div className="field">
        <label htmlFor="rm-title">What do you want to do?</label>
        <input
          id="rm-title"
          className="input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Try the pasta recipe"
          autoFocus
        />
      </div>
      <div className="field">
        <label htmlFor="rm-due">When</label>
        <input id="rm-due" className="input" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="rm-reel">Linked reel (optional)</label>
        <select id="rm-reel" className="select" value={reelId} onChange={(e) => setReelId(e.target.value)}>
          <option value="">None</option>
          {reels.map((r) => (
            <option key={r.id} value={r.id}>{r.title}</option>
          ))}
        </select>
      </div>
      <p className="subtle" style={{ fontSize: 13, margin: 0 }}>
        Your phone app sends the notification when it's due.
      </p>
    </Modal>
  );
}
