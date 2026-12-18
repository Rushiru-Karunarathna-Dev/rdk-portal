import React, { useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AlertCircle, Clock, LogOut, RefreshCw, ShieldCheck, XCircle } from "lucide-react-native";
import { useAuth } from "../context/AuthContext";
import { COMPANY_INFO } from "../lib/rbac";
import { COLORS } from "../lib/theme";
import { GlassBackground } from "../components/GlassBackground";
import { PrimaryButton } from "../components/UI";

export function LoginScreen() {
  const { pendingProfile, loading, firebaseReady, error, signInWithGoogle, refreshProfile, signOut } =
    useAuth();
  const [busy, setBusy] = useState(false);

  const handleGoogle = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <GlassBackground />
      <SafeAreaView style={styles.root}>
        <View style={styles.card}>
          <View pointerEvents="none" style={styles.cardSheen} />
        <View style={styles.logoWrap}>
          <Image
            source={require("../assets/rdk-logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.title}>Internal Management Portal</Text>
        <Text style={styles.subtitle}>
          {COMPANY_INFO.legalName} · {COMPANY_INFO.location}
        </Text>

        {!firebaseReady && (
          <View style={styles.warnBox}>
            <AlertCircle size={16} color={COLORS.amber} style={{ marginTop: 1 }} />
            <Text style={styles.warnText}>
              Firebase Android setup required: place{" "}
              <Text style={styles.mono}>google-services.json</Text> in{" "}
              <Text style={styles.mono}>android/app/</Text>, set{" "}
              <Text style={styles.mono}>GOOGLE_WEB_CLIENT_ID</Text> in{" "}
              <Text style={styles.mono}>src/config/firebase.ts</Text>, and rebuild. See{" "}
              <Text style={styles.mono}>MOBILE_FIREBASE_SETUP.md</Text>.
            </Text>
          </View>
        )}

        {error ? (
          <View style={styles.errBox}>
            <AlertCircle size={16} color={COLORS.rose} style={{ marginTop: 1 }} />
            <Text style={styles.errText}>{error}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={COLORS.cyan} />
            <Text style={styles.muted}>Checking session…</Text>
          </View>
        ) : pendingProfile ? (
          <View style={styles.pendingBox}>
            {pendingProfile.status === "pending" ? (
              <Clock size={38} color={COLORS.amber} />
            ) : (
              <XCircle size={38} color={COLORS.rose} />
            )}
            <Text style={styles.pendingTitle}>
              {pendingProfile.status === "pending"
                ? "Waiting for CEO Approval"
                : pendingProfile.status === "rejected"
                  ? "Access Request Declined"
                  : "Account Deactivated"}
            </Text>
            <Text style={styles.pendingName}>{pendingProfile.name}</Text>
            <Text style={styles.pendingEmail}>{pendingProfile.email}</Text>
            <Text style={styles.pendingDesc}>
              {pendingProfile.status === "pending"
                ? "Your Google sign-in request was sent to the CEO. Once approved with a role (Director or Accountant), this app opens automatically."
                : "Contact the CEO if you think this is a mistake."}
            </Text>
            <View style={styles.pendingBtns}>
              {pendingProfile.status === "pending" && (
                <Pressable onPress={refreshProfile} style={[styles.actionBtn, styles.checkBtn]}>
                  <RefreshCw size={14} color={COLORS.cyan} />
                  <Text style={[styles.actionBtnText, { color: COLORS.cyan }]}>Check Status</Text>
                </Pressable>
              )}
              <Pressable onPress={signOut} style={[styles.actionBtn, styles.outBtn]}>
                <LogOut size={14} color={COLORS.textMuted} />
                <Text style={[styles.actionBtnText, { color: COLORS.textMuted }]}>Sign Out</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={{ marginTop: 24, width: "100%" }}>
            <PrimaryButton
              title={busy ? "Signing in…" : "Continue with Google"}
              onPress={handleGoogle}
              disabled={busy || !firebaseReady}
              color={COLORS.white}
              textColor={COLORS.darkText}
            />
            <Text style={styles.helper}>
              Sign in with your Gmail account. New team members must be approved and assigned a role
              by the CEO before entering.
            </Text>
          </View>
        )}

        <View style={styles.footer}>
          <ShieldCheck size={14} color={COLORS.cyanStrong} />
          <Text style={styles.footerText}>CEO-approved Google accounts only</Text>
        </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "transparent",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: "rgba(11, 22, 44, 0.72)",
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
    borderRadius: 28,
    padding: 24,
    alignItems: "center",
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOpacity: 0.48,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  cardSheen: {
    position: "absolute",
    top: 0,
    left: 24,
    right: 24,
    height: 1,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
  },
  logoWrap: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  logo: {
    width: 180,
    height: 30,
  },
  title: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "700",
    marginTop: 20,
    textAlign: "center",
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 4,
    textAlign: "center",
  },
  warnBox: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: 12,
    padding: 12,
    marginTop: 18,
    width: "100%",
  },
  warnText: {
    color: "#fde68a",
    fontSize: 12,
    flex: 1,
    lineHeight: 17,
  },
  mono: {
    fontWeight: "700",
  },
  errBox: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: COLORS.roseBg,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
    width: "100%",
  },
  errText: {
    color: "#fecdd3",
    fontSize: 12,
    flex: 1,
  },
  centerBox: {
    marginTop: 28,
    alignItems: "center",
    gap: 10,
  },
  muted: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  helper: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: "center",
    marginTop: 14,
    lineHeight: 17,
  },
  pendingBox: {
    marginTop: 20,
    width: "100%",
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    padding: 20,
    alignItems: "center",
  },
  pendingTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "700",
    marginTop: 10,
  },
  pendingName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
    marginTop: 6,
  },
  pendingEmail: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  pendingDesc: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: "center",
    marginTop: 12,
    lineHeight: 17,
  },
  pendingBtns: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
    width: "100%",
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  checkBtn: {
    backgroundColor: COLORS.cyanBg,
    borderColor: COLORS.cyanBorder,
  },
  outBtn: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderLight,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: "600",
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 22,
    paddingTop: 14,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    width: "100%",
    justifyContent: "center",
  },
  footerText: {
    color: COLORS.textDim,
    fontSize: 11,
  },
});
