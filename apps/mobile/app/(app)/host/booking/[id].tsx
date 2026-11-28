import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { checkVehicle, submitArrivalCode } from "../../../../src/api/host";
import { ApiRequestError } from "../../../../src/api/client";
import { Button } from "../../../../src/components/button";
import { Field } from "../../../../src/components/field";
import { Notice } from "../../../../src/components/notice";
import { BrandHeader } from "../../../../src/components/brand-header";
import { Header, Screen } from "../../../../src/components/seeker/ui";
import { colors, fonts, layout } from "../../../../src/constants/theme";
import { useApiClient } from "../../../../src/services/api";

export default function HostArrivalScreen() {
  const { id, plate, status } = useLocalSearchParams<{ id: string; plate?: string; status?: string }>();
  const bookingId = Array.isArray(id) ? id[0] : id;
  const vehicle = Array.isArray(plate) ? plate[0] : plate;
  const bookingStatus = Array.isArray(status) ? status[0] : status;
  const api = useApiClient();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const check = useMutation({
    mutationFn: (decision: "MATCH" | "MISMATCH_DECLINED" | "MISMATCH_OVERRIDE") =>
      checkVehicle(api, bookingId ?? "", decision, decision === "MISMATCH_OVERRIDE" ? "I ACCEPT THE RISK" : undefined),
    onSuccess: (_data, decision) => {
      setReady(decision !== "MISMATCH_DECLINED");
      setMessage(decision === "MISMATCH_DECLINED" ? "Arrival declined." : "Vehicle recorded. Ask the driver for the 6-digit code.");
    },
    onError: (error) => setMessage(error instanceof ApiRequestError ? error.message : "The vehicle check could not be saved."),
  });
  const arrive = useMutation({
    mutationFn: () => submitArrivalCode(api, bookingId ?? "", code.trim()),
    onSuccess: () => setMessage("Access code verified for this booking."),
    onError: (error) => setMessage(error instanceof ApiRequestError ? error.message : "The code could not be verified."),
  });
  return (
    <Screen scroll tabInset>
      <BrandHeader />
      <Header title="Arrival" subtitle="Confirm the registered vehicle before entering the driver's code." onBack={() => router.back()} />
      <Text style={styles.copy}>
        Status {bookingStatus || "Unknown"}
        {"\n"}
        Registered vehicle {vehicle || "Not supplied"}
      </Text>
      <Button label="Vehicle matches" onPress={() => check.mutate("MATCH")} loading={check.isPending} />
      <Button label="Decline mismatch" variant="secondary" onPress={() => check.mutate("MISMATCH_DECLINED")} />
      <Button label="Override and accept the risk" variant="secondary" onPress={() => check.mutate("MISMATCH_OVERRIDE")} />
      {ready ? <Field label="6-digit access code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} /> : null}
      {ready ? <Button label="Verify code" loading={arrive.isPending} onPress={() => arrive.mutate()} /> : null}
      {message ? <Notice message={message} tone={message.includes("verified") || message.includes("recorded") ? "success" : "danger"} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  copy: { color: colors.charcoal, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, marginBottom: layout.micro },
});
