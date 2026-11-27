import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { acceptConsent, fetchConsent, withdrawConsent, type ConsentKind, type ConsentRecord } from "../../../src/api/consent";
import { ApiRequestError } from "../../../src/api/client";
import { Header, Screen } from "../../../src/components/seeker/ui";
import { colors, fonts, layout } from "../../../src/constants/theme";
import { useApiClient } from "../../../src/services/api";
import { useExpireSession } from "../../../src/services/query";

const TERMS = "https://www.place2park.me/terms-and-conditions";
const PRIVACY = "https://www.place2park.me/privacy-policy";
const STATUS = { accepted: "Accepted", withdrawn: "Withdrawn", action_required: "Action required" } as const;

export default function ConsentScreen() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const consent = useQuery({ queryKey: ["consent"], queryFn: () => fetchConsent(api) });
  const [message, setMessage] = useState<string | null>(null);
  useExpireSession(consent.error);

  function apply(next: ConsentRecord) {
    queryClient.setQueryData(["consent"], next);
  }

  async function accept(type: ConsentKind) {
    setMessage(null);
    try {
      apply(await acceptConsent(api, type));
    } catch (error) {
      setMessage(error instanceof ApiRequestError ? error.message : "The acknowledgement could not be saved.");
    }
  }

  function withdraw(type: ConsentKind) {
    Alert.alert(
      "Withdraw acknowledgement?",
      "Withdrawing either required acknowledgement disables new booking creation until you accept the required documents again. Your account, support access, and booking history stay available.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Withdraw",
          style: "destructive",
          onPress: () => {
            void withdrawConsent(api, type).then(apply).catch((error: unknown) => {
              setMessage(error instanceof ApiRequestError ? error.message : "The acknowledgement could not be withdrawn.");
            });
          },
        },
      ]
    );
  }

  const view = consent.data;
  return (
    <Screen scroll>
      <Header title="Consent preferences" subtitle="Both acknowledgements are required before a new booking." onBack={() => router.back()} />
      {message ? <Text style={styles.error}>{message}</Text> : null}
      {view ? (
        <>
          <ConsentRow label="Terms & Conditions" url={TERMS} status={STATUS[view.terms.status]} accepted={view.terms.status === "accepted"} onAccept={() => void accept("TERMS")} onWithdraw={() => withdraw("TERMS")} />
          <ConsentRow label="Privacy Policy" url={PRIVACY} status={STATUS[view.privacy.status]} accepted={view.privacy.status === "accepted"} onAccept={() => void accept("PRIVACY")} onWithdraw={() => withdraw("PRIVACY")} />
        </>
      ) : null}
    </Screen>
  );
}

function ConsentRow({
  label,
  url,
  status,
  accepted,
  onAccept,
  onWithdraw,
}: {
  label: string;
  url: string;
  status: string;
  accepted: boolean;
  onAccept: () => void;
  onWithdraw: () => void;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.label} onPress={() => void Linking.openURL(url)}>{label}</Text>
      <Text style={styles.status}>{status}</Text>
      <Pressable accessibilityRole="button" onPress={accepted ? onWithdraw : onAccept} style={styles.action}>
        <Text style={styles.actionLabel}>{accepted ? "Withdraw" : "Accept"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: layout.gap,
    gap: layout.tight,
    alignSelf: "stretch",
  },
  label: { color: colors.blue, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  status: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  action: { alignSelf: "flex-start", minHeight: layout.hit, justifyContent: "center" },
  actionLabel: { color: colors.blue, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  error: { color: colors.danger, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
});
