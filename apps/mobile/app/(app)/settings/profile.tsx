import { useCallback, useState } from "react";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { addVehicle, listVehicles, removeVehicle } from "../../../src/api/bookings";
import { confirmEmailChange, fetchProfile, requestEmailChange, saveProfile, uploadAccountPhoto } from "../../../src/api/settings";
import { ApiRequestError } from "../../../src/api/client";
import { Button } from "../../../src/components/button";
import { Field } from "../../../src/components/field";
import { Notice } from "../../../src/components/notice";
import { SettingValue, SettingsCard, SettingsNote } from "../../../src/components/settings-ui";
import { Chip, Cluster, ErrorState, Header, Screen, SectionToolbar, SkeletonBlock } from "../../../src/components/seeker/ui";
import { colors, fonts, layout } from "../../../src/constants/theme";
import { normalizeIndianMobile } from "../../../src/lib/account-rules";
import { mediaUrl } from "../../../src/lib/media-url";
import { profilePhotoUpload } from "../../../src/lib/profile-photo";
import { emailChangeIssue, joinedLabel, profileIssues, roleLabel, vehicleIssues, type ProfileDetails } from "../../../src/lib/settings";
import { createSubmitLock } from "../../../src/lib/submit-lock";
import { useApiClient } from "../../../src/services/api";
import { useAuth } from "../../../src/services/auth-context";
import { useExpireSession } from "../../../src/services/query";

export default function ProfileSettingsScreen() {
  const api = useApiClient();
  const { refresh } = useAuth();
  const queryClient = useQueryClient();
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile(api) });
  const vehicles = useQuery({ queryKey: ["vehicles"], queryFn: () => listVehicles(api) });
  useExpireSession(profile.error ?? vehicles.error);
  const [run] = useState(() => createSubmitLock());
  const [name, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [plate, setPlate] = useState("");
  const [vehicleName, setVehicleName] = useState("");
  const [type, setType] = useState<"CAR" | "BIKE">("CAR");
  const [editingVehicles, setEditingVehicles] = useState(false);
  const [addingVehicle, setAddingVehicle] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [tone, setTone] = useState<"danger" | "success">("danger");
  const [busy, setBusy] = useState(false);
  const current = profile.data;
  const nameValue = name ?? current?.name ?? "";
  const phoneValue = phone ?? current?.phone ?? "";
  const emailValue = email ?? current?.email ?? "";
  const clearMessage = useCallback(() => setMessage(null), []);

  function report(text: string, nextTone: "danger" | "success" = "danger") {
    setTone(nextTone);
    setMessage(text);
  }

  async function save() {
    if (!current) return;
    const issues = profileIssues({ name: nameValue, phone: phoneValue });
    setErrors(issues);
    if (issues.name || issues.phone) return;
    await run(async () => {
      setBusy(true);
      try {
        await saveProfile(api, {
          name: nameValue.trim(),
          phone: phoneValue.trim() ? normalizeIndianMobile(phoneValue) ?? "" : "",
          preferredVehicleType: current.preferredVehicleType ?? "CAR",
          notifyEmail: current.notifyEmail,
          notifyReminders: current.notifyReminders,
        });
        await Promise.all([profile.refetch(), refresh(), queryClient.invalidateQueries({ queryKey: ["account-settings"] })]);
        setName(null);
        setPhone(null);
        report("Profile updated.", "success");
      } catch (error) {
        report(error instanceof ApiRequestError ? error.message : "Couldn't save your profile.");
      } finally {
        setBusy(false);
      }
    });
  }

  async function sendCode() {
    const issue = emailChangeIssue(emailValue);
    setErrors((currentErrors) => ({ ...currentErrors, email: issue }));
    if (issue) return;
    await run(async () => {
      setBusy(true);
      try {
        const result = await requestEmailChange(api, emailValue.trim());
        setPendingToken(result.pendingToken);
        setOtp("");
        report(`Code sent to ${result.maskedEmail}.`, "success");
      } catch (error) {
        report(error instanceof ApiRequestError ? error.message : "We couldn't send that code.");
      } finally {
        setBusy(false);
      }
    });
  }

  async function confirmCode() {
    if (!pendingToken || otp.length !== 6) return;
    await run(async () => {
      setBusy(true);
      try {
        await confirmEmailChange(api, pendingToken, otp);
        setPendingToken(null);
        setOtp("");
        setEmail(null);
        await Promise.all([profile.refetch(), refresh()]);
        report("Email updated.", "success");
      } catch (error) {
        report(error instanceof ApiRequestError ? error.message : "That code could not be confirmed.");
      } finally {
        setBusy(false);
      }
    });
  }

  async function choosePhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      report("Photo access is needed to update your profile photo.");
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (picked.canceled || !picked.assets[0]) return;
    const part = profilePhotoUpload(picked.assets[0]);
    if ("error" in part) {
      report(part.error);
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const uploaded = await uploadAccountPhoto(part);
      queryClient.setQueryData(["profile"], (currentProfile: ProfileDetails | undefined) =>
        currentProfile ? { ...currentProfile, image: uploaded.image || currentProfile.image } : currentProfile
      );
      await Promise.all([profile.refetch(), refresh()]);
      report("Profile photo updated.", "success");
    } catch (error) {
      const detail =
        error instanceof ApiRequestError
          ? error.message
          : error instanceof Error && error.message
            ? error.message
            : "We couldn't store that photo.";
      report(detail);
    } finally {
      setBusy(false);
    }
  }

  function closeVehicleEditor() {
    setEditingVehicles(false);
    setAddingVehicle(false);
    setPlate("");
    setVehicleName("");
    setType("CAR");
    setErrors((currentErrors) => ({ ...currentErrors, plate: null }));
  }

  async function saveVehicle() {
    const name = vehicleName.trim().toUpperCase();
    const number = plate.trim().toUpperCase();
    const issue = vehicleIssues({ plate: number, name });
    setErrors((currentErrors) => ({ ...currentErrors, plate: issue }));
    if (issue) return;
    await run(async () => {
      setBusy(true);
      try {
        await addVehicle(api, { type, plate: number, make: name, model: "" });
        setAddingVehicle(false);
        setPlate("");
        setVehicleName("");
        setType("CAR");
        await vehicles.refetch();
        report("Vehicle added.", "success");
      } catch (error) {
        report(error instanceof ApiRequestError ? error.message : "Couldn't add vehicle.");
      } finally {
        setBusy(false);
      }
    });
  }

  function confirmRemoveVehicle(id: string, vehiclePlate: string) {
    Alert.alert("Remove vehicle", `Remove ${vehiclePlate}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () =>
          void removeVehicle(api, id)
            .then(() => vehicles.refetch())
            .then(() => report("Vehicle removed.", "success"))
            .catch((error: unknown) => report(error instanceof ApiRequestError ? error.message : "Couldn't remove vehicle.")),
      },
    ]);
  }

  const editAction = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={editingVehicles ? "Done editing vehicles" : "Edit vehicles"}
      onPress={() => {
        if (editingVehicles) {
          closeVehicleEditor();
          return;
        }
        setEditingVehicles(true);
        setAddingVehicle(false);
      }}
      style={styles.textAction}
    >
      <Text style={styles.link}>{editingVehicles ? "Done" : "Edit"}</Text>
    </Pressable>
  );

  return (
    <Screen scroll>
      <Header title="Profile" subtitle="Your photo, name, email, and phone. Account preferences live in Settings." onBack={() => router.back()} />
      <Notice message={message} tone={tone} onDismiss={clearMessage} />
      {profile.isPending ? <SkeletonBlock /> : null}
      {profile.isError ? <ErrorState message="Profile could not be loaded." onRetry={() => void profile.refetch()} /> : null}
      {current ? (
        <View style={styles.stack}>
          <View style={styles.photoRow}>
            {mediaUrl(current.image) ? (
              <Image
                source={{ uri: mediaUrl(current.image) }}
                style={styles.avatar}
                accessibilityIgnoresInvertColors
              />
            ) : (
              <View style={styles.avatar} />
            )}
            <Pressable accessibilityRole="button" onPress={() => void choosePhoto()} disabled={busy} style={styles.photoCopy}>
              <Text style={styles.link}>{busy ? "Uploading…" : "Change photo"}</Text>
              <Text style={styles.photoHint}>JPEG, PNG or WebP, up to 5 MB.</Text>
            </Pressable>
          </View>
          <Field label="Full name" value={nameValue} maxLength={80} onChangeText={setName} error={errors.name} />
          <Field label="Phone" value={phoneValue} keyboardType="phone-pad" maxLength={16} onChangeText={setPhone} placeholder="+91 98765 43210" error={errors.phone} />
          <Button label="Save" loading={busy} onPress={() => void save()} />
          <Field label="Email" value={emailValue} autoCapitalize="none" keyboardType="email-address" onChangeText={setEmail} error={errors.email} />
          <Button label="Send email code" variant="secondary" loading={busy} onPress={() => void sendCode()} />
          {pendingToken ? (
            <>
              <Field label="Verification code" value={otp} keyboardType="number-pad" maxLength={6} onChangeText={setOtp} />
              <Button label="Confirm code" disabled={otp.length !== 6} loading={busy} onPress={() => void confirmCode()} />
            </>
          ) : null}
          <Text style={styles.meta}>Account type: {roleLabel(current.role)}. This cannot be changed here.</Text>
          <Text style={styles.meta}>Joined {joinedLabel(current.joinedAt)}.</Text>
        </View>
      ) : null}
      <SectionToolbar title="Vehicles" action={editAction} />
      {vehicles.isPending ? <SettingsNote>Loading vehicles</SettingsNote> : null}
      {vehicles.isError ? <SettingsNote>Vehicles could not be loaded.</SettingsNote> : null}
      {vehicles.isSuccess && vehicles.data.length === 0 && !editingVehicles ? (
        <SettingsNote>No vehicles yet. Tap Edit to add one for bookings.</SettingsNote>
      ) : null}
      {vehicles.data && vehicles.data.length > 0 ? (
        <SettingsCard>
          {vehicles.data.map((vehicle) =>
            editingVehicles ? (
              <View key={vehicle.id} style={styles.vehicleEdit}>
                <View style={styles.vehicleCopy}>
                  <Text style={styles.vehiclePlate}>
                    {vehicle.plate}
                    {vehicle.isDefault ? " · Default" : ""}
                  </Text>
                  <Text style={styles.vehicleMeta}>{vehicle.make?.trim() || (vehicle.type === "BIKE" ? "Bike" : "Car")}</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove vehicle ${vehicle.plate}`}
                  onPress={() => confirmRemoveVehicle(vehicle.id, vehicle.plate)}
                  style={styles.textAction}
                >
                  <Text style={styles.remove}>Remove</Text>
                </Pressable>
              </View>
            ) : (
              <SettingValue
                key={vehicle.id}
                label={`${vehicle.plate}${vehicle.isDefault ? " · Default" : ""}`}
                value={vehicle.make?.trim() || (vehicle.type === "BIKE" ? "Bike" : "Car")}
              />
            )
          )}
        </SettingsCard>
      ) : null}
      {editingVehicles ? (
        addingVehicle ? (
          <View style={styles.stack}>
            <Cluster>
              <Chip label="Car" selected={type === "CAR"} onPress={() => setType("CAR")} />
              <Chip label="Bike / scooter" selected={type === "BIKE"} onPress={() => setType("BIKE")} />
            </Cluster>
            <Field
              label="Vehicle name"
              value={vehicleName}
              autoCapitalize="characters"
              maxLength={40}
              onChangeText={(value) => setVehicleName(value.toUpperCase())}
            />
            <Field
              label="Vehicle number"
              value={plate}
              autoCapitalize="characters"
              maxLength={15}
              onChangeText={(value) => setPlate(value.toUpperCase())}
              error={errors.plate}
            />
            <Button label="Save vehicle" loading={busy} onPress={() => void saveVehicle()} />
            <Button label="Cancel" variant="secondary" onPress={() => setAddingVehicle(false)} />
          </View>
        ) : (
          <Button label="Add vehicle" variant="secondary" onPress={() => setAddingVehicle(true)} />
        )
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: layout.gap, alignSelf: "stretch" },
  photoRow: { flexDirection: "row", alignItems: "center", gap: layout.gap },
  avatar: {
    width: layout.avatar,
    height: layout.avatar,
    borderRadius: layout.avatar / 2,
    backgroundColor: colors.soft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  photoCopy: { flex: 1, gap: layout.micro, minWidth: 0, minHeight: layout.hit, justifyContent: "center" },
  photoHint: { color: colors.muted, fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
  link: { color: colors.blue, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  meta: { color: colors.muted, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  textAction: { minHeight: layout.hit, justifyContent: "center" },
  vehicleEdit: {
    minHeight: layout.row,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 12,
  },
  vehicleCopy: { flex: 1, gap: layout.micro, minWidth: 0 },
  vehiclePlate: { color: colors.charcoal, fontFamily: fonts.medium, fontSize: 15, lineHeight: 20 },
  vehicleMeta: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  remove: { color: colors.danger, fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
});
