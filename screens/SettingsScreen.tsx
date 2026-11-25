import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  Linking,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import Constants from "expo-constants";
import SettingsRow from "../components/SettingsRow";
import BottomNavBar from "../components/BottomNavBar";
import { useAuth } from "../contexts/AuthContext";
import { useReminders } from "../contexts/RemindersContext";
import {
  getCategories,
  getAllUserReels,
  getAllPendingReminders,
  getCompletedReminders,
} from "../services/firestore";
import {
  getNotificationsEnabled,
  setNotificationsEnabled as saveNotificationsEnabled,
} from "../services/notifications";

interface SettingsScreenProps {
  onTabPress?: (tabKey: string) => void;
}

type Sheet = "editProfile" | "storage" | "help" | "privacy" | null;

const HELP_ITEMS: { q: string; a: string }[] = [
  {
    q: "How do I save a reel?",
    a: "In Instagram, tap Share on a reel and choose Reel Vault. You can also tap + on the Home screen and paste the reel link.",
  },
  {
    q: "Why does a reel say it can't be played here?",
    a: "Instagram blocks some reels from playing outside its app, often because of licensed music. Tap Watch on Instagram to open it there.",
  },
  {
    q: "How do I change a category's cover or delete it?",
    a: "Open the category and tap the pencil icon. You can pick a cover image, rename it, or delete it along with all its reels.",
  },
  {
    q: "How do reminders work?",
    a: "Add a reminder from the Reminders tab. With notifications on, you'll get a notification at the time you picked.",
  },
];

const PRIVACY_TEXT = [
  "Reel Vault stores your account details (name, email, profile photo), the reels you save, your notes, categories and reminders in Google Firebase, linked to your Google account. Only you can see them.",
  "When you save a reel, its link is sent to a third-party Instagram data service (via RapidAPI) to fetch the video and thumbnail. If you use AI summaries, the reel caption is sent to Groq to generate the summary.",
  "Category cover images you pick are resized and stored with your categories. Reminder notifications are scheduled on your device only.",
  "Deleting a reel or category removes it from the database. Logging out removes your session from this device.",
];

export default function SettingsScreen({ onTabPress }: SettingsScreenProps) {
  const { user, logout, updateDisplayName } = useAuth();
  const { refreshReminders } = useReminders();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [sheet, setSheet] = useState<Sheet>(null);

  // Edit profile
  const [nameDraft, setNameDraft] = useState("");
  const [isSavingName, setIsSavingName] = useState(false);

  // Data & storage
  const [stats, setStats] = useState<{ label: string; value: number }[] | null>(null);

  useEffect(() => {
    getNotificationsEnabled().then(setNotificationsEnabled);
  }, []);

  const handleToggleNotifications = async (value: boolean) => {
    setNotificationsEnabled(value);
    const enabled = await saveNotificationsEnabled(value);
    setNotificationsEnabled(enabled);
    if (value && !enabled) {
      Alert.alert(
        "Notifications blocked",
        "Allow notifications for Reel Vault in your phone's settings to get reminder alerts.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Open Settings", onPress: () => Linking.openSettings() },
        ]
      );
    }
    refreshReminders(); // reschedules or clears pending notifications
  };

  const openEditProfile = () => {
    setNameDraft(user?.displayName ?? "");
    setSheet("editProfile");
  };

  const handleSaveName = async () => {
    const name = nameDraft.trim();
    if (!name) return;
    setIsSavingName(true);
    try {
      await updateDisplayName(name);
      setSheet(null);
    } catch (error) {
      console.error("Failed to update name:", error);
      Alert.alert("Error", "Couldn't update your name. Try again.");
    } finally {
      setIsSavingName(false);
    }
  };

  const openStorage = async () => {
    setStats(null);
    setSheet("storage");
    if (!user?.uid) return;
    try {
      const [categories, reels, pending, completed] = await Promise.all([
        getCategories(user.uid),
        getAllUserReels(user.uid),
        getAllPendingReminders(user.uid),
        getCompletedReminders(user.uid),
      ]);
      setStats([
        { label: "Categories", value: categories.length },
        { label: "Saved reels", value: reels.length },
        { label: "Reels with notes", value: reels.filter((r) => r.noteSnippet?.trim()).length },
        { label: "Active reminders", value: pending.length },
        { label: "Completed reminders", value: completed.length },
      ]);
    } catch (error) {
      console.error("Failed to load stats:", error);
      setStats([]);
    }
  };

  const confirmLogout = () => {
    Alert.alert("Log Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Log Out", style: "destructive", onPress: logout },
    ]);
  };

  const renderSheetBody = () => {
    switch (sheet) {
      case "editProfile":
        return (
          <>
            <Text className="text-gray-400 text-[13px] font-bold mb-2">Display name</Text>
            <TextInput
              value={nameDraft}
              onChangeText={setNameDraft}
              placeholder="Your name"
              placeholderTextColor="#666"
              autoFocus
              className="bg-[#2A2A2A] text-white rounded-2xl p-4 text-base border border-[#333]"
            />
            <Text className="text-gray-500 text-xs mt-2">
              Email and photo come from your Google account.
            </Text>
            <TouchableOpacity
              onPress={handleSaveName}
              disabled={isSavingName || !nameDraft.trim()}
              activeOpacity={0.8}
              className="bg-[#00C278] rounded-2xl p-4 items-center mt-6"
              style={{ opacity: isSavingName || !nameDraft.trim() ? 0.6 : 1 }}
            >
              {isSavingName ? (
                <ActivityIndicator color="#000" />
              ) : (
                <Text className="text-black text-base font-bold">Save</Text>
              )}
            </TouchableOpacity>
          </>
        );
      case "storage":
        return stats === null ? (
          <ActivityIndicator color="#FFF" style={{ marginVertical: 24 }} />
        ) : stats.length === 0 ? (
          <Text className="text-gray-400">Couldn't load your data. Try again later.</Text>
        ) : (
          <>
            {stats.map((s, i) => (
              <View
                key={s.label}
                className={`flex-row justify-between py-3.5 ${
                  i < stats.length - 1 ? "border-b border-[#2A2A2A]" : ""
                }`}
              >
                <Text className="text-gray-300 text-[15px]">{s.label}</Text>
                <Text className="text-white text-[15px] font-bold">{s.value}</Text>
              </View>
            ))}
            <Text className="text-gray-500 text-xs mt-4">
              Everything is stored in the cloud with your Google account, so it's there when you
              reinstall or switch phones.
            </Text>
          </>
        );
      case "help":
        return HELP_ITEMS.map((item) => (
          <View key={item.q} className="mb-5">
            <Text className="text-white text-[15px] font-bold mb-1.5">{item.q}</Text>
            <Text className="text-gray-400 text-sm leading-5">{item.a}</Text>
          </View>
        ));
      case "privacy":
        return PRIVACY_TEXT.map((p) => (
          <Text key={p} className="text-gray-300 text-sm leading-5 mb-4">
            {p}
          </Text>
        ));
      default:
        return null;
    }
  };

  const sheetTitle: Record<Exclude<Sheet, null>, string> = {
    editProfile: "Edit Profile",
    storage: "Data & Storage",
    help: "Help Center",
    privacy: "Privacy Policy",
  };

  return (
    <View className="flex-1 bg-black">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Main Header */}
        <Text className="text-white text-5xl font-bold px-5 mt-4">
          Settings
        </Text>

        {/* Profile Card — uses real user data from AuthContext */}
        <TouchableOpacity
          className="bg-[#121212] rounded-3xl flex-row items-center justify-between p-4 mx-5 my-6"
          activeOpacity={0.8}
          onPress={openEditProfile}
        >
          <View className="flex-row items-center flex-1 mr-3">
            {user?.photoURL ? (
              <Image
                source={{ uri: user.photoURL }}
                className="w-14 h-14 rounded-full"
                style={{
                  borderWidth: 2,
                  borderColor: "rgba(240,101,67,0.5)",
                }}
                resizeMode="cover"
              />
            ) : (
              <View
                className="w-14 h-14 rounded-full bg-[#1A1A1A] items-center justify-center"
                style={{
                  borderWidth: 2,
                  borderColor: "rgba(240,101,67,0.5)",
                }}
              >
                <Feather name="user" size={24} color="#888888" />
              </View>
            )}
            <View className="ml-4 flex-1">
              <Text
                className="text-white text-lg font-bold"
                numberOfLines={1}
              >
                {user?.displayName ?? "User"}
              </Text>
              <Text
                className="text-gray-400 text-sm mt-0.5"
                numberOfLines={1}
              >
                {user?.email ?? ""}
              </Text>
            </View>
          </View>
          <View className="w-9 h-9 bg-[#1A1A1A] rounded-full items-center justify-center">
            <Feather name="chevron-right" size={18} color="#888888" />
          </View>
        </TouchableOpacity>

        {/* ACCOUNT Section */}
        <Text className="text-gray-500 text-xs font-bold tracking-widest px-5 mt-4 mb-3">
          ACCOUNT
        </Text>
        <View className="bg-[#121212] rounded-3xl mx-5 overflow-hidden">
          <SettingsRow icon="user" title="Edit Profile" onPress={openEditProfile} />
          <SettingsRow
            icon="lock"
            title="Google Account & Security"
            onPress={() => Linking.openURL("https://myaccount.google.com/security")}
          />
          <SettingsRow
            icon="bell"
            title="Reminder Notifications"
            hasToggle
            toggleValue={notificationsEnabled}
            onToggle={handleToggleNotifications}
            showChevron={false}
            isLast
          />
        </View>

        {/* APP SETTINGS Section */}
        <Text className="text-gray-500 text-xs font-bold tracking-widest px-5 mt-8 mb-3">
          APP SETTINGS
        </Text>
        <View className="bg-[#121212] rounded-3xl mx-5 overflow-hidden">
          <SettingsRow
            icon="moon"
            title="Appearance"
            rightText="Dark Mode"
            onPress={() =>
              Alert.alert("Appearance", "Reel Vault is designed for dark mode, so it's the only theme for now.")
            }
          />
          <SettingsRow icon="database" title="Data & Storage" onPress={openStorage} />
          <SettingsRow
            icon="type"
            title="Language"
            rightText="English (US)"
            isLast
            onPress={() =>
              Alert.alert("Language", "English is the only language available right now.")
            }
          />
        </View>

        {/* SUPPORT & ABOUT Section */}
        <Text className="text-gray-500 text-xs font-bold tracking-widest px-5 mt-8 mb-3">
          SUPPORT & ABOUT
        </Text>
        <View className="bg-[#121212] rounded-3xl mx-5 overflow-hidden">
          <SettingsRow icon="help-circle" title="Help Center" onPress={() => setSheet("help")} />
          <SettingsRow icon="shield" title="Privacy Policy" onPress={() => setSheet("privacy")} />
          <SettingsRow
            icon="log-out"
            title="Log Out"
            isDestructive
            showChevron={false}
            isLast
            onPress={confirmLogout}
          />
        </View>

        <Text className="text-gray-600 text-xs text-center mt-8">
          Reel Vault v{Constants.expoConfig?.version ?? "1.0.0"}
        </Text>
      </ScrollView>

      <BottomNavBar activeTab="profile" onTabPress={onTabPress} />

      {/* Bottom sheet for Edit Profile / Data & Storage / Help / Privacy */}
      <Modal
        visible={sheet !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setSheet(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          className="flex-1 justify-end"
          style={{ backgroundColor: "rgba(0,0,0,0.7)" }}
        >
          <TouchableOpacity className="flex-1" activeOpacity={1} onPress={() => setSheet(null)} />
          <View className="bg-[#1A1A1A] rounded-t-3xl px-6 pt-5 pb-10 border-t border-[#2A2A2A]" style={{ maxHeight: "80%" }}>
            <View className="flex-row items-center justify-between mb-5">
              <Text className="text-white text-xl font-bold">
                {sheet ? sheetTitle[sheet] : ""}
              </Text>
              <TouchableOpacity
                onPress={() => setSheet(null)}
                className="bg-white/10 rounded-full p-1.5"
              >
                <Feather name="x" size={20} color="#FFF" />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {renderSheetBody()}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
