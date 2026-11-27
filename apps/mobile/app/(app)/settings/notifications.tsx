import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAccountSettings, saveNotificationPreferences } from "../../../src/api/settings";
import { ApiRequestError } from "../../../src/api/client";
import { Notice } from "../../../src/components/notice";
import { ErrorState, Header, Screen, SkeletonBlock } from "../../../src/components/seeker/ui";
import { SettingSwitch, SettingsCallout, SettingsCard } from "../../../src/components/settings-ui";
import { colors, fonts, layout } from "../../../src/constants/theme";
import { LOCKED_NOTIFICATIONS, NOTIFICATION_GROUPS, toggleNotification, type NotificationKey } from "../../../src/lib/settings";
import { createSubmitLock } from "../../../src/lib/submit-lock";
import { useApiClient } from "../../../src/services/api";
import { useExpireSession } from "../../../src/services/query";

export default function NotificationSettingsScreen() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: ["account-settings"], queryFn: () => fetchAccountSettings(api) });
  useExpireSession(settings.error);
  const [run] = useState(() => createSubmitLock());
  const [message, setMessage] = useState<string | null>(null);
  const [tone, setTone] = useState<"danger" | "success">("success");
  const prefs = settings.data?.notifications;

  function save(channelName: "email" | "inApp", key: NotificationKey, enabled: boolean) {
    if (!prefs) return;
    const next = toggleNotification(prefs, channelName, key, enabled);
    void run(async () => {
      try {
        await saveNotificationPreferences(api, next);
        await queryClient.invalidateQueries({ queryKey: ["account-settings"] });
        setTone("success");
        setMessage("Notification preferences saved.");
      } catch (error) {
        setTone("danger");
        setMessage(error instanceof ApiRequestError ? error.message : "We couldn't save those preferences.");
        await settings.refetch();
      }
    });
  }

  return (
    <Screen scroll>
      <Header title="Notifications" subtitle="Each choice has email and in-app switches. Required booking, payment, and refund notices stay on." onBack={() => router.back()} />
      <SettingsCallout>Security and support notices stay on. They cover account access and support replies.</SettingsCallout>
      {settings.isPending ? <SkeletonBlock /> : null}
      {settings.isError ? <ErrorState message={settings.error instanceof ApiRequestError ? settings.error.message : "We couldn't load your settings."} onRetry={() => void settings.refetch()} /> : null}
      {prefs
        ? NOTIFICATION_GROUPS.map((group) => (
            <SettingsCard key={group.title}>
              <Text style={styles.groupTitle}>{group.title}</Text>
              {group.items.map((item) => {
                const locked = LOCKED_NOTIFICATIONS.has(item.key);
                return (
                  <View key={item.key} style={styles.item}>
                    <Text style={styles.itemLabel}>
                      {item.label}
                      {locked ? " · required" : ""}
                    </Text>
                    <SettingSwitch label={`${item.label} email`} disabled={locked || settings.isFetching} value={prefs.email[item.key]} onChange={(value) => save("email", item.key, value)} />
                    <SettingSwitch label={`${item.label} in app`} disabled={locked || settings.isFetching} value={prefs.inApp[item.key]} onChange={(value) => save("inApp", item.key, value)} />
                  </View>
                );
              })}
            </SettingsCard>
          ))
        : null}
      {message ? <Notice message={message} tone={tone} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  groupTitle: {
    color: colors.charcoal,
    fontFamily: fonts.semibold,
    fontSize: 16,
    lineHeight: 22,
    paddingTop: 14,
    paddingBottom: layout.tight,
  },
  item: { paddingBottom: layout.tight },
  itemLabel: {
    color: colors.charcoal,
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 20,
    paddingTop: 10,
  },
});
