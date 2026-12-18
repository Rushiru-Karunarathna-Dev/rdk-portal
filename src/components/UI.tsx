import React from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from "react-native";
import { X } from "lucide-react-native";
import { COLORS } from "../lib/theme";

const BADGE_MAP: Record<string, { bg: string; border: string; text: string; label?: string }> = {
  ceo: { bg: COLORS.cyanBg, border: COLORS.cyanBorder, text: COLORS.cyan, label: "CEO" },
  director: { bg: COLORS.blueBg, border: "rgba(59,130,246,0.35)", text: COLORS.blue },
  accountant: { bg: COLORS.emeraldBg, border: COLORS.emeraldBorder, text: COLORS.emerald },
  pending: { bg: COLORS.amberBg, border: COLORS.amberBorder, text: COLORS.amber },
  approved: { bg: COLORS.emeraldBg, border: COLORS.emeraldBorder, text: COLORS.emerald },
  rejected: { bg: COLORS.roseBg, border: COLORS.roseBorder, text: COLORS.rose },
  paid: { bg: COLORS.emeraldBg, border: COLORS.emeraldBorder, text: COLORS.emerald },
  partial: { bg: COLORS.amberBg, border: COLORS.amberBorder, text: COLORS.amber },
  sent: { bg: COLORS.blueBg, border: "rgba(59,130,246,0.35)", text: COLORS.blue },
  overdue: { bg: COLORS.roseBg, border: COLORS.roseBorder, text: COLORS.rose },
  draft: { bg: "rgba(100,116,139,0.2)", border: COLORS.borderLight, text: COLORS.textMuted },
  company: {
    bg: COLORS.blueBg,
    border: "rgba(59,130,246,0.35)",
    text: COLORS.blue,
    label: "Company Paid",
  },
  personal: {
    bg: COLORS.fuchsiaBg,
    border: "rgba(217,70,239,0.35)",
    text: COLORS.fuchsia,
    label: "Out-of-Pocket",
  },
  reimbursed: { bg: COLORS.tealBg, border: "rgba(20,184,166,0.35)", text: COLORS.teal },
  capital: { bg: COLORS.cyanBg, border: COLORS.cyanBorder, text: COLORS.cyan },
  investment: { bg: COLORS.emeraldBg, border: COLORS.emeraldBorder, text: COLORS.emerald },
  loan: { bg: COLORS.amberBg, border: COLORS.amberBorder, text: COLORS.amber },
  new: { bg: COLORS.cyanBg, border: COLORS.cyanBorder, text: COLORS.cyan },
  contacted: { bg: COLORS.blueBg, border: "rgba(59,130,246,0.35)", text: COLORS.blue },
  proposal: { bg: "rgba(99,102,241,0.18)", border: "rgba(99,102,241,0.35)", text: "#a5b4fc" },
  won: { bg: COLORS.emeraldBg, border: COLORS.emeraldBorder, text: COLORS.emerald },
  lost: { bg: COLORS.roseBg, border: COLORS.roseBorder, text: COLORS.rose },
  discovery: { bg: COLORS.blueBg, border: "rgba(59,130,246,0.35)", text: COLORS.blue },
  prototyping: { bg: COLORS.fuchsiaBg, border: "rgba(217,70,239,0.35)", text: COLORS.fuchsia },
  development: { bg: COLORS.cyanBg, border: COLORS.cyanBorder, text: COLORS.cyan },
  handover: {
    bg: COLORS.amberBg,
    border: COLORS.amberBorder,
    text: COLORS.amber,
    label: "Handover",
  },
  completed: { bg: COLORS.emeraldBg, border: COLORS.emeraldBorder, text: COLORS.emerald },
  in_progress: {
    bg: COLORS.cyanBg,
    border: COLORS.cyanBorder,
    text: COLORS.cyan,
    label: "In Progress",
  },
  invoiced: { bg: COLORS.blueBg, border: "rgba(59,130,246,0.35)", text: COLORS.blue },
  active: { bg: COLORS.emeraldBg, border: COLORS.emeraldBorder, text: COLORS.emerald },
  inactive: { bg: "rgba(100,116,139,0.2)", border: COLORS.borderLight, text: COLORS.textMuted },
  doc: { bg: COLORS.blueBg, border: "rgba(59,130,246,0.35)", text: COLORS.blue, label: "Google Doc" },
  sheet: {
    bg: COLORS.emeraldBg,
    border: COLORS.emeraldBorder,
    text: COLORS.emerald,
    label: "Google Sheet",
  },
  other: { bg: COLORS.cyanBg, border: COLORS.cyanBorder, text: COLORS.cyan, label: "Drive / Link" },
};

export function Badge({ status, label }: { status: string; label?: string }) {
  const cfg = BADGE_MAP[status] ?? {
    bg: "rgba(51,65,85,0.4)",
    border: COLORS.borderLight,
    text: COLORS.textMuted,
  };
  const text =
    label ??
    cfg.label ??
    status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " ");
  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
      <Text style={[styles.badgeText, { color: cfg.text }]}>{text}</Text>
    </View>
  );
}

export function Card({
  children,
  style,
  highlight,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  highlight?: boolean;
}) {
  return (
    <View
      style={[
        styles.card,
        highlight && styles.cardHighlight,
        style,
      ]}
    >
      <View
        pointerEvents="none"
        style={[
          styles.cardSheen,
          highlight && { backgroundColor: "rgba(34, 211, 238, 0.22)" },
        ]}
      />
      {children}
    </View>
  );
}

export function EmptyState({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptySub}>{subtitle}</Text> : null}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  disabled,
  color = COLORS.cyanStrong,
  textColor = COLORS.darkText,
  style,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  color?: string;
  textColor?: string;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.primaryBtn,
        { backgroundColor: color, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      <Text style={[styles.primaryBtnText, { color: textColor }]}>{title}</Text>
    </Pressable>
  );
}

export function SmallButton({
  title,
  onPress,
  variant = "neutral",
  icon,
}: {
  title: string;
  onPress: () => void;
  variant?: "neutral" | "cyan" | "emerald" | "rose" | "amber" | "teal";
  icon?: React.ReactNode;
}) {
  const palette = {
    neutral: { bg: COLORS.surfaceAlt, border: COLORS.borderLight, text: COLORS.text },
    cyan: { bg: COLORS.cyanBg, border: COLORS.cyanBorder, text: COLORS.cyan },
    emerald: { bg: COLORS.emeraldBg, border: COLORS.emeraldBorder, text: COLORS.emerald },
    rose: { bg: COLORS.roseBg, border: COLORS.roseBorder, text: COLORS.rose },
    amber: { bg: COLORS.amberBg, border: COLORS.amberBorder, text: COLORS.amber },
    teal: { bg: COLORS.tealBg, border: "rgba(20,184,166,0.35)", text: COLORS.teal },
  }[variant];
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.smallBtn,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {icon}
      <Text style={[styles.smallBtnText, { color: palette.text }]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        active && { backgroundColor: COLORS.cyanBg, borderColor: COLORS.cyanBorder },
      ]}
    >
      <Text style={[styles.chipText, active && { color: COLORS.cyan }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  ...props
}: TextInputProps & { label: string }) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={COLORS.textDim}
        {...props}
        style={[
          styles.input,
          props.multiline && { minHeight: 72, textAlignVertical: "top" },
          props.style,
        ]}
      />
    </View>
  );
}

export function OptionPicker<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (val: T) => void;
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.optionRow}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              style={[
                styles.optionBtn,
                active && { backgroundColor: COLORS.cyanBg, borderColor: COLORS.cyanBorder },
              ]}
            >
              <Text style={[styles.optionText, active && { color: COLORS.cyan }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function FormModal({
  visible,
  title,
  subtitle,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.modalBackdrop}
      >
        <View style={styles.modalSheet}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>{title}</Text>
              {subtitle ? <Text style={styles.modalSub}>{subtitle}</Text> : null}
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
              <X size={20} color={COLORS.textMuted} />
            </Pressable>
          </View>
          <ScrollView
            style={{ maxHeight: "82%" }}
            contentContainerStyle={{ padding: 18, paddingBottom: 28 }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: "flex-start",
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "600",
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    padding: 15,
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  cardHighlight: {
    backgroundColor: "rgba(8, 30, 56, 0.72)",
    borderColor: COLORS.cyanBorder,
    shadowColor: "#06b6d4",
    shadowOpacity: 0.22,
    shadowRadius: 18,
  },
  cardSheen: {
    position: "absolute",
    top: 0,
    left: 16,
    right: 16,
    height: 1,
    backgroundColor: COLORS.glassSheen,
  },
  empty: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    paddingVertical: 32,
    paddingHorizontal: 18,
    alignItems: "center",
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "600",
  },
  emptySub: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 4,
    textAlign: "center",
  },
  primaryBtn: {
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  smallBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  smallBtnText: {
    fontSize: 11,
    fontWeight: "600",
  },
  chip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 6,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "500",
    color: COLORS.textMuted,
  },
  fieldWrap: {
    marginBottom: 12,
  },
  fieldLabel: {
    color: "#cbd5e1",
    fontSize: 12,
    fontWeight: "500",
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
    fontSize: 14,
  },
  optionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  optionBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    backgroundColor: COLORS.bg,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  optionText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "500",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 18, 0.72)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: COLORS.surfaceStrong,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: COLORS.cyanBorder,
    maxHeight: "90%",
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 16,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
  },
  modalSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
});
