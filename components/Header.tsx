import React from "react";
import { View, Text, TouchableOpacity, Image } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "../contexts/AuthContext";

interface HeaderProps {
  onAddReel?: () => void;
  onOpenSettings?: () => void;
}

export default function Header({ onAddReel, onOpenSettings }: HeaderProps) {
  const { user } = useAuth();
  const firstName = user?.displayName?.split(" ")[0] || "there";

  return (
    <View className="px-5 pt-2 pb-4">
      {/* Top row */}
      <View className="flex-row items-center justify-between">
        {/* Left: Logo + Greeting */}
        <View className="flex-row items-center gap-3 flex-1 mr-3">
          <Image
            source={require("../assets/images/logo.png")}
            style={{ width: 44, height: 44 }}
          />
          <Text className="text-white text-2xl font-bold flex-shrink" numberOfLines={1}>
            Hello, {firstName}
          </Text>
        </View>

        {/* Right: Add + Settings buttons */}
        <View className="flex-row items-center gap-2.5">
          <TouchableOpacity
            className="w-11 h-11 bg-accent rounded-full items-center justify-center"
            activeOpacity={0.8}
            onPress={onAddReel}
          >
            <Feather name="plus" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity
            className="w-11 h-11 bg-[#1A1A1A] rounded-full items-center justify-center"
            activeOpacity={0.8}
            onPress={onOpenSettings}
          >
            <Feather name="sliders" size={18} color="#A0A0A0" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Subtitle */}
      <Text className="text-gray-400 text-base mt-3 ml-1">
        Let's get things done today.
      </Text>
    </View>
  );
}
