import { Redirect, type Href } from "expo-router";
import { PROVIDER_HOME_HREF } from "../../src/lib/provider-navigation";
import { isProviderRole } from "../../src/lib/settings";
import { useAuth } from "../../src/services/auth-context";

export default function AppIndex() {
  const { state } = useAuth();
  if (state.status === "signed-in" && isProviderRole(state.user.role)) {
    return <Redirect href={PROVIDER_HOME_HREF} />;
  }
  return <Redirect href={"/(app)/(tabs)" as Href} />;
}
