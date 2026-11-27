import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Calendar from "lucide-react-native/icons/calendar";
import Clock from "lucide-react-native/icons/clock";
import { colors, fonts, layout } from "../../constants/theme";
import { dateChoices, timeChoices } from "../../lib/booking";
import {
  formatExploreDateLabel,
  formatExploreTimeLabel,
  type ExploreSchedule,
} from "../../lib/explore-schedule";
import { Chip, Sheet } from "./ui";

const dates = dateChoices();
const times = timeChoices();

export function ExploreScheduleBar({
  schedule,
  message,
  onChange,
}: {
  schedule: ExploreSchedule;
  message: string | null;
  onChange: (next: ExploreSchedule) => void;
}) {
  const [sheet, setSheet] = useState<"date" | "start" | "end" | null>(null);

  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>When do you need parking?</Text>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Parking date"
          onPress={() => setSheet("date")}
          style={[styles.control, schedule.date ? styles.controlSelected : null]}
        >
          <Calendar color={schedule.date ? colors.blue : colors.muted} size={16} strokeWidth={2} />
          <Text style={[styles.value, schedule.date ? styles.valueSelected : null]} numberOfLines={1}>
            {schedule.date ? formatExploreDateLabel(schedule.date) : "Parking date"}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start time"
          onPress={() => setSheet("start")}
          style={[styles.control, schedule.startTime ? styles.controlSelected : null]}
        >
          <Clock color={schedule.startTime ? colors.blue : colors.muted} size={16} strokeWidth={2} />
          <Text style={[styles.value, schedule.startTime ? styles.valueSelected : null]} numberOfLines={1}>
            {formatExploreTimeLabel(schedule.startTime, "Start")}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="End time"
          onPress={() => setSheet("end")}
          style={[styles.control, schedule.endTime ? styles.controlSelected : null]}
        >
          <Clock color={schedule.endTime ? colors.blue : colors.muted} size={16} strokeWidth={2} />
          <Text style={[styles.value, schedule.endTime ? styles.valueSelected : null]} numberOfLines={1}>
            {formatExploreTimeLabel(schedule.endTime, "End")}
          </Text>
        </Pressable>
      </View>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <Text style={styles.note}>Search preference only. Availability is verified by the server for that window.</Text>

      <Sheet visible={sheet === "date"} title="Parking date" onClose={() => setSheet(null)}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {dates.map((value) => (
            <Chip
              key={value}
              label={formatExploreDateLabel(value)}
              selected={schedule.date === value}
              onPress={() => {
                onChange({ ...schedule, date: value });
                setSheet(null);
              }}
            />
          ))}
        </ScrollView>
      </Sheet>
      <Sheet visible={sheet === "start"} title="Start time" onClose={() => setSheet(null)}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {times.map((value) => (
            <Chip
              key={value}
              label={formatExploreTimeLabel(value, value)}
              selected={schedule.startTime === value}
              onPress={() => {
                onChange({ ...schedule, startTime: value });
                setSheet(null);
              }}
            />
          ))}
        </ScrollView>
      </Sheet>
      <Sheet visible={sheet === "end"} title="End time" onClose={() => setSheet(null)}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {times.map((value) => (
            <Chip
              key={value}
              label={formatExploreTimeLabel(value, value)}
              selected={schedule.endTime === value}
              onPress={() => {
                onChange({ ...schedule, endTime: value });
                setSheet(null);
              }}
            />
          ))}
        </ScrollView>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: layout.tight, alignSelf: "stretch" },
  heading: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: layout.tight },
  control: {
    minHeight: layout.hit,
    borderRadius: layout.controlRadius,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: layout.tight,
    flexGrow: 1,
    flexBasis: 108,
  },
  controlSelected: { borderColor: colors.blue, backgroundColor: colors.soft },
  value: { color: colors.muted, fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, flexShrink: 1 },
  valueSelected: { color: colors.charcoal },
  message: { color: colors.charcoal, fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  note: { color: colors.muted, fontFamily: fonts.regular, fontSize: 12, lineHeight: 17 },
  chipRow: { gap: layout.tight, paddingVertical: layout.micro, alignItems: "center" },
});
