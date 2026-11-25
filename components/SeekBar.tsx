import React, { useEffect, useRef, useState } from "react";
import { View, Text, PanResponder, StyleSheet } from "react-native";
import type { VideoPlayer } from "expo-video";

interface SeekBarProps {
  player: VideoPlayer;
}

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) seconds = 0;
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** Draggable progress bar: tap or drag anywhere on the track to jump to that point. */
export default function SeekBar({ player }: SeekBarProps) {
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [scrubTime, setScrubTime] = useState<number | null>(null);

  const trackRef = useRef<View>(null);
  const track = useRef({ pageX: 0, width: 1 });
  const durationRef = useRef(0);

  useEffect(() => {
    player.timeUpdateEventInterval = 0.25;
    const sub = player.addListener("timeUpdate", ({ currentTime }) => {
      setCurrentTime(currentTime);
      if (player.duration > 0 && player.duration !== durationRef.current) {
        durationRef.current = player.duration;
        setDuration(player.duration);
      }
    });
    return () => sub.remove();
  }, [player]);

  const timeAt = (pageX: number) => {
    const ratio = (pageX - track.current.pageX) / track.current.width;
    return Math.min(Math.max(ratio, 0), 1) * durationRef.current;
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => durationRef.current > 0,
      onMoveShouldSetPanResponder: () => durationRef.current > 0,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const pageX = e.nativeEvent.pageX;
        // Re-measure in case the layout moved since the last drag
        trackRef.current?.measure((_x, _y, width, _h, px) => {
          track.current = { pageX: px, width: width || 1 };
          setScrubTime(timeAt(pageX));
        });
      },
      onPanResponderMove: (e) => setScrubTime(timeAt(e.nativeEvent.pageX)),
      onPanResponderRelease: (e) => {
        const t = timeAt(e.nativeEvent.pageX);
        player.currentTime = t;
        setCurrentTime(t);
        setScrubTime(null);
      },
      onPanResponderTerminate: () => setScrubTime(null),
    })
  ).current;

  const shownTime = scrubTime ?? currentTime;
  const progress = duration > 0 ? Math.min(shownTime / duration, 1) : 0;

  return (
    <View style={styles.container}>
      <Text style={styles.time}>{formatTime(shownTime)}</Text>
      <View ref={trackRef} collapsable={false} style={styles.touchArea} {...panResponder.panHandlers}>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progress * 100}%` }]} />
        </View>
        <View
          style={[
            styles.thumb,
            { left: `${progress * 100}%` },
            scrubTime !== null && styles.thumbActive,
          ]}
        />
      </View>
      <Text style={styles.time}>{formatTime(duration)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  time: {
    color: "#DDDDDD",
    fontSize: 11,
    fontVariant: ["tabular-nums"],
    minWidth: 30,
    textAlign: "center",
  },
  // Taller than the visible track so it's easy to grab
  touchArea: {
    flex: 1,
    height: 28,
    justifyContent: "center",
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.25)",
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    backgroundColor: "#F06543",
  },
  thumb: {
    position: "absolute",
    width: 14,
    height: 14,
    borderRadius: 7,
    marginLeft: -7,
    backgroundColor: "#FFFFFF",
  },
  thumbActive: {
    width: 20,
    height: 20,
    borderRadius: 10,
    marginLeft: -10,
  },
});
