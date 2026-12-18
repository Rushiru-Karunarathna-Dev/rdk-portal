import React, { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  FolderKanban,
  Receipt,
  TrendingUp,
  Wallet,
  XCircle,
} from "lucide-react-native";
import { Badge, Card, EmptyState, SmallButton } from "../components/UI";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { computeCompanyFinance } from "../lib/finance";
import { formatDate, formatLKR } from "../lib/format";
import { canReviewExpense, COMPANY_INFO, hasPermission, ROLE_LABELS } from "../lib/rbac";
import { COLORS } from "../lib/theme";

export function DashboardScreen({
  onNavigate,
}: {
  onNavigate: (target: string) => void;
}) {
  const { user } = useAuth();
  const { inquiries, projects, invoices, expenses, investments, users, reviewExpense } = useData();

  const daysToLaunch = useMemo(() => {
    const launchMs = new Date(`${COMPANY_INFO.launchDate}T00:00:00`).getTime();
    return Math.ceil((launchMs - Date.now()) / (1000 * 60 * 60 * 24));
  }, []);

  if (!user) return null;

  const finance = computeCompanyFinance(investments, invoices, expenses);
  const activeProjects = projects.filter((p) => p.stage !== "completed");
  const activeProjectsValue = activeProjects.reduce((s, p) => s + p.totalBudget, 0);
  const openInquiries = inquiries.filter(
    (i) => i.status === "new" || i.status === "contacted" || i.status === "proposal"
  );
  const pendingExpenses = expenses.filter((e) => e.status === "pending");
  const unpaidInvoices = invoices.filter((i) => i.status !== "paid" && i.status !== "draft");
  const pendingUsers = users.filter((u) => u.status === "pending").length;
  const isCEO = user.role === "ceo";
  const isLeadership = hasPermission(user.role, "manage_inquiries");

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {/* Greeting */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heading}>Welcome, {user.name.split(" ")[0]}</Text>
          <Text style={styles.sub}>
            {ROLE_LABELS[user.role]} · {COMPANY_INFO.legalName}
          </Text>
        </View>
        <Badge status={user.role} />
      </View>

      {daysToLaunch >= 0 && (
        <View style={styles.launchPill}>
          <CalendarClock size={15} color={COLORS.cyan} />
          <Text style={styles.launchText}>
            Official Launch: <Text style={{ fontWeight: "700" }}>Jan 1, 2027</Text>{" "}
            {daysToLaunch === 0 ? "(Today!)" : `(${daysToLaunch}d left)`}
          </Text>
        </View>
      )}

      {/* CEO pending access banner */}
      {isCEO && pendingUsers > 0 && (
        <Pressable onPress={() => onNavigate("team")} style={styles.alertBanner}>
          <Clock size={18} color={COLORS.amber} />
          <Text style={styles.alertText}>
            <Text style={{ fontWeight: "700" }}>{pendingUsers}</Text> Google sign-in request
            {pendingUsers === 1 ? "" : "s"} waiting for approval
          </Text>
          <ChevronRight size={16} color={COLORS.amber} />
        </Pressable>
      )}

      {/* Company Balance Hero Card */}
      <Card highlight style={styles.heroCard}>
        <View style={styles.kpiTop}>
          <Text style={styles.kpiLabel}>COMPANY AVAILABLE BALANCE</Text>
          <Wallet size={18} color={COLORS.cyan} />
        </View>
        <Text
          style={[
            styles.heroAmount,
            { color: finance.companyBalance >= 0 ? COLORS.cyan : COLORS.rose },
          ]}
        >
          {formatLKR(finance.companyBalance)}
        </Text>
        <Text style={styles.heroMeta}>
          Capital {formatLKR(finance.totalInvestments)} + Income {formatLKR(finance.totalCollected)}{" "}
          − Out {formatLKR(finance.companyPaidExpenses + finance.reimbursedPersonalExpenses)}
        </Text>
        {finance.unreimbursedPersonalExpenses > 0 && (
          <Text style={styles.owedLine}>
            Still owed to team: {formatLKR(finance.unreimbursedPersonalExpenses)} · Free cash:{" "}
            {formatLKR(finance.freeCashAfterReimbursements)}
          </Text>
        )}
      </Card>

      {/* 2-col KPI grid */}
      <View style={styles.grid}>
        <Card style={styles.gridItem}>
          <View style={styles.kpiTop}>
            <Text style={styles.kpiLabel}>REVENUE</Text>
            <TrendingUp size={15} color={COLORS.emerald} />
          </View>
          <Text style={styles.kpiVal}>{formatLKR(finance.totalCollected)}</Text>
          <Text style={styles.kpiSub}>Due: {formatLKR(finance.totalReceivable)}</Text>
        </Card>

        <Card style={styles.gridItem}>
          <View style={styles.kpiTop}>
            <Text style={styles.kpiLabel}>EXPENSES</Text>
            <Receipt size={15} color={COLORS.rose} />
          </View>
          <Text style={styles.kpiVal}>{formatLKR(finance.approvedExpenses)}</Text>
          <Text style={styles.kpiSub}>
            Co: {formatLKR(finance.companyPaidExpenses)} · Team:{" "}
            {formatLKR(finance.personalApprovedExpenses)}
          </Text>
        </Card>

        <Card style={styles.gridItem}>
          <View style={styles.kpiTop}>
            <Text style={styles.kpiLabel}>PROJECTS</Text>
            <FolderKanban size={15} color={COLORS.blue} />
          </View>
          <Text style={styles.kpiVal}>{activeProjects.length} Active</Text>
          <Text style={styles.kpiSub}>{formatLKR(activeProjectsValue)}</Text>
        </Card>

        <Card style={styles.gridItem}>
          <View style={styles.kpiTop}>
            <Text style={styles.kpiLabel}>{isLeadership ? "LEADS / PENDING" : "OWED TO TEAM"}</Text>
            <Clock size={15} color={COLORS.amber} />
          </View>
          <Text style={[styles.kpiVal, { color: COLORS.amber }]}>
            {isLeadership
              ? `${openInquiries.length} / ${pendingExpenses.length}`
              : formatLKR(finance.unreimbursedPersonalExpenses)}
          </Text>
          <Text style={styles.kpiSub}>
            {isLeadership ? "Open leads / Approvals" : `${unpaidInvoices.length} unpaid invoices`}
          </Text>
        </Card>
      </View>

      {/* Pending Expense Approvals */}
      <View style={styles.secHeader}>
        <Text style={styles.secTitle}>Pending Expense Approvals ({pendingExpenses.length})</Text>
        <Pressable onPress={() => onNavigate("expenses")}>
          <Text style={styles.secLink}>See all</Text>
        </Pressable>
      </View>
      {pendingExpenses.length === 0 ? (
        <EmptyState title="No pending expenses" subtitle="All expense requests are reviewed." />
      ) : (
        pendingExpenses.slice(0, 4).map((exp) => {
          const check = canReviewExpense(user, exp);
          return (
            <Card key={exp.id} style={{ marginBottom: 10 }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.itemTitle}>{exp.title}</Text>
                  <Text style={styles.itemSub}>
                    {exp.submittedByName} · {formatDate(exp.date)} ·{" "}
                    {exp.paymentSource === "personal" ? "Out-of-Pocket" : "Company Paid"}
                  </Text>
                </View>
                <Text style={styles.amberAmt}>{formatLKR(exp.amount)}</Text>
              </View>
              <View style={styles.btnRow}>
                {check.allowed ? (
                  <>
                    <SmallButton
                      title="Approve"
                      variant="emerald"
                      icon={<CheckCircle2 size={13} color={COLORS.emerald} />}
                      onPress={() => reviewExpense(exp, "approved")}
                    />
                    <SmallButton
                      title="Reject"
                      variant="rose"
                      icon={<XCircle size={13} color={COLORS.rose} />}
                      onPress={() => reviewExpense(exp, "rejected")}
                    />
                  </>
                ) : (
                  <Text style={styles.reasonText}>{check.reason}</Text>
                )}
              </View>
            </Card>
          );
        })
      )}

      {/* Unpaid Invoices */}
      <View style={styles.secHeader}>
        <Text style={styles.secTitle}>Unpaid Invoices ({unpaidInvoices.length})</Text>
        <Pressable onPress={() => onNavigate("invoices")}>
          <Text style={styles.secLink}>See all</Text>
        </Pressable>
      </View>
      {unpaidInvoices.length === 0 ? (
        <EmptyState title="All invoices settled" subtitle="No pending client payments." />
      ) : (
        unpaidInvoices.slice(0, 4).map((inv) => (
          <Card key={inv.id} style={{ marginBottom: 10 }}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.itemTitle}>
                  {inv.invoiceNumber} · {inv.clientName}
                </Text>
                <Text style={styles.itemSub}>
                  Due {formatDate(inv.dueDate)} · Paid {formatLKR(inv.amountPaid)}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end", gap: 4 }}>
                <Text style={styles.whiteAmt}>{formatLKR(inv.total - inv.amountPaid)}</Text>
                <Badge status={inv.status} />
              </View>
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "transparent" },
  content: { padding: 16, paddingBottom: 104 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  heading: { color: COLORS.text, fontSize: 22, fontWeight: "800" },
  sub: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  launchPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.cyanBg,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 12,
  },
  launchText: { color: "#cffafe", fontSize: 12 },
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: 14,
    padding: 12,
    marginTop: 12,
  },
  alertText: { color: "#fef3c7", fontSize: 12, flex: 1 },
  heroCard: { marginTop: 14, padding: 16 },
  kpiTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  kpiLabel: { color: COLORS.textMuted, fontSize: 10, fontWeight: "700", letterSpacing: 0.6 },
  heroAmount: { fontSize: 28, fontWeight: "800", marginTop: 8 },
  heroMeta: { color: COLORS.textMuted, fontSize: 11, marginTop: 4 },
  owedLine: { color: COLORS.amber, fontSize: 11, fontWeight: "600", marginTop: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 },
  gridItem: { width: "48.3%" },
  kpiVal: { color: COLORS.text, fontSize: 16, fontWeight: "800", marginTop: 6 },
  kpiSub: { color: COLORS.textMuted, fontSize: 10, marginTop: 2 },
  secHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 20,
    marginBottom: 10,
  },
  secTitle: { color: COLORS.text, fontSize: 15, fontWeight: "700" },
  secLink: { color: COLORS.cyan, fontSize: 12, fontWeight: "600" },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  itemTitle: { color: COLORS.text, fontSize: 14, fontWeight: "600" },
  itemSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  amberAmt: { color: COLORS.amber, fontSize: 14, fontWeight: "700" },
  whiteAmt: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  btnRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  reasonText: { color: COLORS.textMuted, fontSize: 11 },
});
