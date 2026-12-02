import { useState, type ReactNode } from "react";
import {
  Bell,
  ChevronRight,
  Database,
  HelpCircle,
  Lock,
  LogOut,
  Moon,
  Shield,
  Smartphone,
  User as UserIcon,
} from "lucide-react";
import { useStore } from "../store";
import { Modal } from "../components/ui";

type Sheet = "profile" | "storage" | "help" | "privacy" | null;

const HELP = [
  ["How do I save a reel?", "Click “Save a reel” and paste an Instagram link. On your phone, share a reel from Instagram straight to Reel Vault."],
  ["Why does a reel play through Instagram's embed?", "Instagram's direct video links expire. Reel Vault tries to fetch a fresh one; if that fails it falls back to Instagram's own player. Some reels (often ones with licensed music) can only be watched on Instagram."],
  ["Keyboard shortcuts in the player", "Space to play/pause, ← / → to skip 5 seconds, M to mute, F for fullscreen, N to show notes, Esc to close."],
  ["Is this the same data as my phone?", "Yes. The website and the app read the same vault in the cloud, so anything you add or change shows up in both."],
];

const PRIVACY = [
  "Reel Vault stores your account details (name, email, profile photo), the reels you save, your notes, categories and reminders in Google Firebase, linked to your Google account. Only you can see them.",
  "When you save a reel, its link is sent to a third-party Instagram data service (via RapidAPI) to fetch the video and thumbnail. If you use caption summaries, the caption is sent to Groq to write the summary.",
  "Category cover images are resized and stored with your categories. Reminder notifications are scheduled on your phone only.",
  "Deleting a reel or category removes it from the database. Signing out ends your session in this browser.",
];

export default function Settings() {
  const { user, logout, updateDisplayName, reels, categories, pendingReminders, confirm, toast } = useStore();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const openProfile = () => {
    setName(user?.displayName ?? "");
    setSheet("profile");
  };

  const saveName = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await updateDisplayName(name.trim());
      toast("Name updated");
      setSheet(null);
    } catch (e) {
      console.error(e);
      toast("Couldn't update your name.", "error");
    } finally {
      setSaving(false);
    }
  };

  const signOut = async () => {
    if (await confirm({ title: "Sign out", message: "Sign out of Reel Vault in this browser?", confirmLabel: "Sign out" })) {
      logout();
    }
  };

  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <h1 className="display">Your <span className="accent">space</span></h1>

      <button className="panel profile-card" onClick={openProfile} style={{ width: "100%", textAlign: "left" }}>
        {user?.photoURL ? <img className="avatar" src={user.photoURL} alt="" /> : <span className="avatar" />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 600 }}>{user?.displayName || "You"}</div>
          <div className="subtle">{user?.email}</div>
        </div>
        <ChevronRight size={20} color="var(--dim)" />
      </button>

      <Group title="Account">
        <Row icon={<UserIcon size={17} />} label="Edit profile" onClick={openProfile} />
        <Row icon={<Lock size={17} />} label="Google account & security" href="https://myaccount.google.com/security" />
        <Row icon={<Bell size={17} />} label="Reminder notifications" right={<><Smartphone size={14} /> Sent by the phone app</>} />
      </Group>

      <Group title="App">
        <Row icon={<Moon size={17} />} label="Appearance" right="Obsidian" />
        <Row icon={<Database size={17} />} label="Data & storage" onClick={() => setSheet("storage")} />
      </Group>

      <Group title="Support & about">
        <Row icon={<HelpCircle size={17} />} label="Help center" onClick={() => setSheet("help")} />
        <Row icon={<Shield size={17} />} label="Privacy policy" onClick={() => setSheet("privacy")} />
        <Row icon={<LogOut size={17} />} label="Sign out" danger onClick={signOut} />
      </Group>

      {sheet === "profile" && (
        <Modal
          title="Edit profile"
          onClose={() => setSheet(null)}
          footer={
            <>
              <button className="btn" onClick={() => setSheet(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={saveName} disabled={saving || !name.trim()}>
                {saving ? "Saving…" : "Save"}
              </button>
            </>
          }
        >
          <div className="field">
            <label htmlFor="pf-name">Display name</label>
            <input id="pf-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus onKeyDown={(e) => e.key === "Enter" && saveName()} />
          </div>
          <p className="subtle" style={{ fontSize: 13, margin: 0 }}>Email and photo come from your Google account.</p>
        </Modal>
      )}

      {sheet === "storage" && (
        <Modal title="Data & storage" onClose={() => setSheet(null)}>
          {[
            ["Categories", categories.length],
            ["Saved reels", reels.length],
            ["Reels with notes", reels.filter((r) => r.noteSnippet?.trim()).length],
            ["Active reminders", pendingReminders.length],
          ].map(([label, value]) => (
            <div key={label} style={{ display: "flex", justifyContent: "space-between", padding: "12px 0", borderBottom: "1px solid var(--border)" }}>
              <span className="subtle">{label}</span>
              <b style={{ color: "var(--glow)" }}>{value}</b>
            </div>
          ))}
          <p className="subtle" style={{ fontSize: 13 }}>Everything lives in the cloud with your Google account, shared with the phone app.</p>
        </Modal>
      )}

      {sheet === "help" && (
        <Modal title="Help center" onClose={() => setSheet(null)}>
          {HELP.map(([q, a]) => (
            <div key={q} style={{ marginBottom: 18 }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>{q}</div>
              <div className="subtle" style={{ fontSize: 14 }}>{a}</div>
            </div>
          ))}
        </Modal>
      )}

      {sheet === "privacy" && (
        <Modal title="Privacy policy" onClose={() => setSheet(null)}>
          {PRIVACY.map((p) => (
            <p key={p} className="subtle" style={{ fontSize: 14 }}>{p}</p>
          ))}
        </Modal>
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="settings-group">
      <h4>{title}</h4>
      <div className="settings-list">{children}</div>
    </div>
  );
}

function Row({
  icon,
  label,
  right,
  onClick,
  href,
  danger,
}: {
  icon: ReactNode;
  label: string;
  right?: ReactNode;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
}) {
  const content = (
    <>
      <span className="ic">{icon}</span>
      <span className="label">{label}</span>
      <span className="right">
        {right}
        {(onClick || href) && !danger && <ChevronRight size={17} />}
      </span>
    </>
  );
  const cls = `settings-row${danger ? " danger" : ""}`;
  if (href) {
    return <a className={cls} href={href} target="_blank" rel="noreferrer">{content}</a>;
  }
  return onClick ? (
    <button className={cls} onClick={onClick}>{content}</button>
  ) : (
    <div className={cls} style={{ cursor: "default" }}>{content}</div>
  );
}
