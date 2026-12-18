import React, { useEffect, useState } from "react";
import { BackHandler, Image, Pressable, StatusBar, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  FileText,
  FolderKanban,
  LayoutDashboard,
  Menu,
  Receipt,
} from "lucide-react-native";
import { AuthProvider, useAuth } from "./src/context/AuthContext";
import { DataProvider, useData } from "./src/context/DataContext";
import { GlassBackground } from "./src/components/GlassBackground";
import { COLORS } from "./src/lib/theme";
import { LoginScreen } from "./src/screens/LoginScreen";
import { DashboardScreen } from "./src/screens/DashboardScreen";
import { ProjectsScreen } from "./src/screens/ProjectsScreen";
import { ExpensesScreen } from "./src/screens/ExpensesScreen";
import { InvoicesScreen } from "./src/screens/InvoicesScreen";
import {
  AuditScreen,
  ClientsScreen,
  DocumentsScreen,
  InquiriesScreen,
  InvestmentsScreen,
  MoreMenuScreen,
  TeamScreen,
} from "./src/screens/MoreScreens";

type TabKey = "dashboard" | "projects" | "expenses" | "invoices" | "more";
type SubKey = "inquiries" | "clients" | "investments" | "documents" | "team" | "audit" | null;

function MainShell() {
  const { user } = useAuth();
  const { users } = useData();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<TabKey>("dashboard");
  const [sub, setSub] = useState<SubKey>(null);
  const [invoicePrefill, setInvoicePrefill] = useState<{
    projectId: string;
    milestoneId?: string;
  } | null>(null);

  useEffect(() => {
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      if (sub) {
        setSub(null);
        return true;
      }
      if (tab !== "dashboard") {
        setTab("dashboard");
        return true;
      }
      return false;
    });
    return () => handler.remove();
  }, [sub, tab]);

  if (!user) return <LoginScreen />;

  const pendingAccess =
    user.role === "ceo" ? users.filter((u) => u.status === "pending").length : 0;

  const navigate = (target: string) => {
    if (["dashboard", "projects", "expenses", "invoices", "more"].includes(target)) {
      setSub(null);
      setTab(target as TabKey);
    } else {
      setTab("more");
      setSub(target as SubKey);
    }
  };

  const renderContent = () => {
    if (sub === "inquiries") return <InquiriesScreen onBack={() => setSub(null)} />;
    if (sub === "clients") return <ClientsScreen onBack={() => setSub(null)} />;
    if (sub === "investments") return <InvestmentsScreen onBack={() => setSub(null)} />;
    if (sub === "documents") return <DocumentsScreen onBack={() => setSub(null)} />;
    if (sub === "team") return <TeamScreen onBack={() => setSub(null)} />;
    if (sub === "audit") return <AuditScreen onBack={() => setSub(null)} />;

    if (tab === "projects") {
      return (
        <ProjectsScreen
          onCreateInvoice={(projectId, milestoneId) => {
            setInvoicePrefill({ projectId, milestoneId });
            setTab("invoices");
          }}
        />
      );
    }
    if (tab === "expenses") return <ExpensesScreen />;
    if (tab === "invoices") {
      return (
        <InvoicesScreen
          prefill={invoicePrefill}
          onClearPrefill={() => setInvoicePrefill(null)}
        />
      );
    }
    if (tab === "more") return <MoreMenuScreen onOpen={(s) => setSub(s as SubKey)} />;
    return <DashboardScreen onNavigate={navigate} />;
  };

  const tabs: {
    key: TabKey;
    label: string;
    icon: (active: boolean) => React.ReactNode;
    badge?: number;
  }[] = [
    {
      key: "dashboard",
      label: "Home",
      icon: (a) => <LayoutDashboard size={20} color={a ? COLORS.cyan : COLORS.textDim} />,
    },
    {
      key: "projects",
      label: "Projects",
      icon: (a) => <FolderKanban size={20} color={a ? COLORS.cyan : COLORS.textDim} />,
    },
    {
      key: "expenses",
      label: "Expenses",
      icon: (a) => <Receipt size={20} color={a ? COLORS.cyan : COLORS.textDim} />,
    },
    {
      key: "invoices",
      label: "Invoices",
      icon: (a) => <FileText size={20} color={a ? COLORS.cyan : COLORS.textDim} />,
    },
    {
      key: "more",
      label: "More",
      icon: (a) => <Menu size={20} color={a ? COLORS.cyan : COLORS.textDim} />,
      badge: pendingAccess,
    },
  ];

  return (
    <View style={styles.root}>
      <GlassBackground />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        {/* Compact frosted-glass brand top bar when on root tabs */}
        {!sub && (
          <View style={styles.topBar}>
            <View style={styles.logoPill}>
              <Image
                source={require("./src/assets/rdk-logo.png")}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>
            <View style={styles.topTag}>
              <Text style={styles.topLabel}>PORTAL</Text>
            </View>
          </View>
        )}

        <View style={styles.body}>{renderContent()}</View>

        {/* Floating frosted-glass bottom dock */}
        <View
          style={[styles.dockWrap, { bottom: Math.max(12, insets.bottom + 8) }]}
          pointerEvents="box-none"
        >
          <View style={styles.tabBar}>
            <View pointerEvents="none" style={styles.dockSheen} />
            {tabs.map((t) => {
              const active = tab === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => {
                    setSub(null);
                    setTab(t.key);
                  }}
                  style={[styles.tabItem, active && styles.tabItemActive]}
                >
                  <View>
                    {t.icon(active)}
                    {t.badge ? (
                      <View style={styles.dot}>
                        <Text style={styles.dotText}>{t.badge}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={[styles.tabLabel, active && { color: COLORS.cyan }]}>{t.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <AuthProvider>
        <DataProvider>
          <MainShell />
        </DataProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  safe: { flex: 1, backgroundColor: "transparent" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "rgba(8, 18, 36, 0.72)",
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  logoPill: {
    backgroundColor: COLORS.white,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    shadowColor: "#06b6d4",
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  logo: { width: 112, height: 19 },
  topTag: {
    backgroundColor: COLORS.cyanBg,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  topLabel: {
    color: COLORS.cyan,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  body: { flex: 1, backgroundColor: "transparent" },
  dockWrap: {
    position: "absolute",
    left: 14,
    right: 14,
    bottom: 12,
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: COLORS.surfaceDock,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 24,
    paddingHorizontal: 6,
    paddingVertical: 6,
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOpacity: 0.45,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 14,
  },
  dockSheen: {
    position: "absolute",
    top: 0,
    left: 22,
    right: 22,
    height: 1,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingVertical: 7,
    borderRadius: 18,
  },
  tabItemActive: {
    backgroundColor: COLORS.cyanBg,
  },
  tabLabel: {
    color: COLORS.textDim,
    fontSize: 10,
    fontWeight: "600",
  },
  dot: {
    position: "absolute",
    top: -4,
    right: -10,
    backgroundColor: COLORS.amber,
    borderRadius: 999,
    minWidth: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  dotText: {
    color: COLORS.darkText,
    fontSize: 9,
    fontWeight: "800",
  },
});
