import { useState } from "react";
import { router, type Href } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchPayoutDetails, savePayoutDetails } from "../../../src/api/settings";
import { ApiRequestError } from "../../../src/api/client";
import { Button } from "../../../src/components/button";
import { Field } from "../../../src/components/field";
import { Notice } from "../../../src/components/notice";
import { ErrorState, Header, Screen, SkeletonBlock } from "../../../src/components/seeker/ui";
import { SettingLink, SettingValue, SettingsCard, SettingsNote, SettingsPanel } from "../../../src/components/settings-ui";
import { bankIssues, isHostRole, maskedAccount } from "../../../src/lib/settings";
import { createSubmitLock } from "../../../src/lib/submit-lock";
import { useApiClient } from "../../../src/services/api";
import { useAuth } from "../../../src/services/auth-context";
import { useExpireSession } from "../../../src/services/query";

export default function PaymentSettingsScreen() {
  const api = useApiClient();
  const { state } = useAuth();
  const queryClient = useQueryClient();
  const host = state.status === "signed-in" && isHostRole(state.user.role);
  const payout = useQuery({ queryKey: ["payout-details"], enabled: host, queryFn: () => fetchPayoutDetails(api) });
  useExpireSession(host ? payout.error : null);
  const [editing, setEditing] = useState(false);
  const [holder, setHolder] = useState("");
  const [bank, setBank] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [account, setAccount] = useState("");
  const [confirmAccount, setConfirmAccount] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [tone, setTone] = useState<"danger" | "success">("success");
  const [busy, setBusy] = useState(false);
  const [run] = useState(() => createSubmitLock());
  const details = payout.data;

  function beginEdit() {
    setHolder(details?.accountHolder ?? "");
    setBank(details?.bankName ?? "");
    setIfsc(details?.ifsc ?? "");
    setAccount("");
    setConfirmAccount("");
    setPassword("");
    setErrors({});
    setEditing(true);
  }

  async function save() {
    if (!details) return;
    const nextErrors = bankIssues({
      configured: details.configured,
      accountHolder: holder,
      bankName: bank,
      ifsc,
      accountNumber: account,
      confirmAccountNumber: confirmAccount,
      currentPassword: password,
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const changingAccount = !details.configured || account.length > 0 || confirmAccount.length > 0;
    await run(async () => {
      setBusy(true);
      try {
        const saved = await savePayoutDetails(api, details.configured, {
          accountHolder: holder.trim(),
          bankName: bank.trim(),
          ifsc: ifsc.trim().toUpperCase(),
          ...(changingAccount ? { accountNumber: account, confirmAccountNumber: confirmAccount } : {}),
          ...(details.configured ? { currentPassword: password } : {}),
        });
        setAccount("");
        setConfirmAccount("");
        setPassword("");
        setEditing(false);
        await queryClient.invalidateQueries({ queryKey: ["payout-details"] });
        setTone("success");
        setMessage(saved.verified ? "Bank details saved." : "Bank details saved. An admin will verify them before a payout.");
      } catch (error) {
        const apiError = error instanceof ApiRequestError ? error : null;
        if (apiError?.fieldErrors) setErrors(apiError.fieldErrors);
        setTone("danger");
        setMessage(apiError?.message ?? "Could not save bank details.");
      } finally {
        setBusy(false);
      }
    });
  }

  const status = !details?.configured ? "Not added" : details.verified ? "Verified" : "Awaiting verification";

  return (
    <Screen scroll>
      <Header title="Payments" onBack={() => router.back()} />
      <SettingsNote>Card numbers are entered at checkout and are not saved by Place2Park.</SettingsNote>
      <SettingsCard>
        <SettingLink label="Payment history" onPress={() => router.push("/(app)/payments" as Href)} />
        <SettingLink label="Booking receipts" onPress={() => router.push("/(app)/(tabs)/bookings" as Href)} />
      </SettingsCard>
      {host ? (
        <>
          {payout.isPending ? <SkeletonBlock /> : null}
          {payout.isError ? <ErrorState message={payout.error instanceof ApiRequestError ? payout.error.message : "Couldn't load bank details."} onRetry={() => void payout.refetch()} /> : null}
          {details && !editing ? (
            details.configured ? (
              <>
                <SettingsCard>
                  <SettingValue label="Payout account" value={`Ending ${details.accountLast4 || "—"}`} />
                  <SettingValue label="Verification" value={status} />
                  <SettingValue label="Account holder" value={details.accountHolder || "—"} />
                  <SettingValue label="Bank" value={details.bankName || "—"} />
                  <SettingValue label="IFSC" value={details.ifsc || "—"} />
                  <SettingValue label="Account number" value={maskedAccount(details.accountLast4)} />
                </SettingsCard>
                <Button label="Edit Bank Details" variant="secondary" onPress={beginEdit} />
              </>
            ) : (
              <SettingsPanel>
                <SettingValue label="Payout account" value="Not added" />
                <SettingValue label="Verification" value={status} />
                <SettingsNote>Add your bank details to receive your parking earnings. You can use Place2Park without them.</SettingsNote>
                <Button label="Add Bank Details" onPress={beginEdit} />
              </SettingsPanel>
            )
          ) : null}
          {details && editing && details.configured && !details.hasPassword ? (
            <SettingsPanel>
              <SettingsNote>Set a password before changing bank details. Google sign-in does not include one.</SettingsNote>
              <Button label="Set a password" onPress={() => router.push("/(app)/settings/set-password" as Href)} />
              <Button label="Cancel" variant="secondary" onPress={() => setEditing(false)} />
            </SettingsPanel>
          ) : null}
          {details && editing && !(details.configured && !details.hasPassword) ? (
            <SettingsPanel>
              <Field label="Account holder name" value={holder} onChangeText={setHolder} error={errors.accountHolder} />
              <Field label="Bank name" value={bank} onChangeText={setBank} error={errors.bankName} />
              <Field label="Bank account number" value={account} keyboardType="number-pad" onChangeText={(value) => setAccount(value.replace(/\D/g, "").slice(0, 18))} placeholder={details.configured ? `Leave blank to keep ${maskedAccount(details.accountLast4)}` : "9 to 18 digits"} error={errors.accountNumber} />
              {!details.configured || account.length > 0 || confirmAccount.length > 0 ? (
                <Field label="Confirm bank account number" value={confirmAccount} keyboardType="number-pad" onChangeText={(value) => setConfirmAccount(value.replace(/\D/g, "").slice(0, 18))} error={errors.confirmAccountNumber} />
              ) : null}
              <Field label="IFSC code" value={ifsc} autoCapitalize="characters" maxLength={11} onChangeText={(value) => setIfsc(value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11))} error={errors.ifsc} />
              {details.configured ? <Field label="Current password" value={password} secureTextEntry passwordToggle autoComplete="current-password" onChangeText={setPassword} error={errors.currentPassword} /> : null}
              <Button label="Save bank details" loading={busy} onPress={() => void save()} />
              <Button label="Cancel" variant="secondary" disabled={busy} onPress={() => { setEditing(false); setAccount(""); setConfirmAccount(""); setPassword(""); }} />
            </SettingsPanel>
          ) : null}
          <SettingsCard>
            <SettingLink label="Payout history" onPress={() => router.push("/(app)/host/earnings" as Href)} />
          </SettingsCard>
        </>
      ) : null}
      {message ? <Notice message={message} tone={tone} /> : null}
    </Screen>
  );
}
