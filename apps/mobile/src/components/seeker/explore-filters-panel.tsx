import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "../button";
import { colors, fonts, layout } from "../../constants/theme";
import {
  WITHIN_5_KM,
  toggleBooleanFilter,
  toggleDistanceKm,
  toggleMinRating,
  toggleVehicleFilter,
  type ExploreFilters,
} from "../../lib/explore-location";
import { NEARBY_RADIUS_KM } from "../../lib/listings";
import { activeFilterCount } from "../../lib/explore-schedule";
import { Chip } from "./ui";

export function ExploreFiltersButton({
  open,
  filters,
  onToggle,
}: {
  open: boolean;
  filters: ExploreFilters;
  onToggle: () => void;
}) {
  const count = activeFilterCount({ ...filters, defaultMaxDistanceKm: NEARBY_RADIUS_KM });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={onToggle}
      style={[styles.button, open ? styles.buttonOpen : null]}
    >
      <Text style={styles.buttonLabel}>{open ? "Hide filters" : "Filters"}</Text>
      {count > 0 ? (
        <View style={styles.countBadge}>
          <Text style={styles.count}>{count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function ExploreFiltersPanel({
  draft,
  onChange,
  onApply,
  onClear,
}: {
  draft: ExploreFilters;
  onChange: (next: ExploreFilters) => void;
  onApply: () => void;
  onClear: () => void;
}) {
  return (
    <View style={styles.panel}>
      <Text style={styles.heading}>Parking filters</Text>
      <View style={styles.row}>
        <Chip
          label="Car"
          selected={draft.vehicleType === "CAR"}
          onPress={() => onChange({ ...draft, vehicleType: toggleVehicleFilter(draft.vehicleType, "CAR") })}
        />
        <Chip
          label="Bike"
          selected={draft.vehicleType === "BIKE"}
          onPress={() => onChange({ ...draft, vehicleType: toggleVehicleFilter(draft.vehicleType, "BIKE") })}
        />
        <Chip label="Covered" selected={draft.covered} onPress={() => onChange({ ...draft, covered: toggleBooleanFilter(draft.covered) })} />
        <Chip
          label="EV charging"
          selected={draft.ev}
          onPress={() => onChange({ ...draft, ev: toggleBooleanFilter(draft.ev) })}
        />
        <Chip
          label="Minimum 4-star rating"
          selected={draft.minRating === 4}
          onPress={() => onChange({ ...draft, minRating: toggleMinRating(draft.minRating, 4) })}
        />
        <Chip
          label="Within 5 km"
          selected={draft.maxDistanceKm === WITHIN_5_KM}
          onPress={() => onChange({ ...draft, maxDistanceKm: toggleDistanceKm(draft.maxDistanceKm, WITHIN_5_KM) })}
        />
      </View>
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button label="Clear" variant="secondary" onPress={onClear} />
        </View>
        <View style={styles.action}>
          <Button label="Apply" onPress={onApply} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: layout.hit,
    borderRadius: layout.controlRadius,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: layout.tight,
  },
  buttonOpen: { borderColor: colors.blue, backgroundColor: colors.soft },
  buttonLabel: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18 },
  countBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.blue,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  count: { color: colors.white, fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16 },
  panel: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: layout.radius,
    backgroundColor: colors.white,
    padding: layout.gap,
    gap: 12,
    alignSelf: "stretch",
  },
  heading: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: layout.tight },
  actions: { flexDirection: "row", gap: 10 },
  action: { flex: 1 },
});
