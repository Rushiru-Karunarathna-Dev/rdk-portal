import React, { useState } from "react";
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { CheckCircle2, ExternalLink, HandCoins, Plus, Trash2, XCircle } from "lucide-react-native";
import {
  Badge,
  Card,
  Chip,
  EmptyState,
  Field,
  FormModal,
  OptionPicker,
  PrimaryButton,
  SmallButton,
} from "../components/UI";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { computeCompanyFinance } from "../lib/finance";
import { formatDate, formatLKR, todayISO } from "../lib/format";
import { canReviewExpense } from "../lib/rbac";
import { COLORS } from "../lib/theme";
import type { ExpenseCategory, ExpensePaymentSource } from "../lib/types";

const CATEGORIES: ExpenseCategory[] = [
  "infrastructure",
  "software",
  "office",
  "marketing",
  "legal",
  "salaries",
  "travel",
  "other",
];

export function ExpensesScreen() {
  const { user } = useAuth();
  const {
    expenses,
    investments,
    invoices,
    users,
    projects,
    addExpense,
    reviewExpense,
    markExpenseReimbursed,
    deleteExpense,
  } = useData();

  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState(false);

  const [paymentSource, setPaymentSource] = useState<ExpensePaymentSource>("company");
  const [paidByUid, setPaidByUid] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("software");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [projectId, setProjectId] = useState("");
  const [vendor, setVendor] = useState("");
  const [receiptRef, setReceiptRef] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const finance = computeCompanyFinance(investments, invoices, expenses);
  const canReimburse = user?.role === "ceo" || user?.role === "accountant";
  const approvedUsers = users.filter((u) => u.status === "approved" && u.active);

  const visible = expenses.filter((e) => {
    const src = e.paymentSource ?? "company";
    if (filter === "pending") return e.status === "pending";
    if (filter === "company") return src === "company";
    if (filter === "personal") return src === "personal";
    if (filter === "owed") return src === "personal" && e.status === "approved" && !e.reimbursed;
    return true;
  });

  const openModal = () => {
    setPaymentSource("company");
    setPaidByUid(user?.uid ?? "");
    setTitle("");
    setCategory("software");
    setAmount("");
    setDate(todayISO());
    setProjectId("");
    setVendor("");
    setReceiptRef("");
    setReceiptUrl("");
    setNotes("");
    setOpen(true);
  };

  const handleSave = async () => {
    const num = Number(amount);
    if (!title.trim() || !num || num <= 0) {
      Alert.alert("Missing fields", "Enter a title and valid amount.");
      return;
    }
    setSaving(true);
    try {
      const payer =
        paymentSource === "personal"
          ? approvedUsers.find((u) => u.uid === paidByUid) ?? user
          : null;
      const project = projects.find((p) => p.id === projectId);
      await addExpense({
        title: title.trim(),
        category,
        amount: num,
        date: date.trim() || todayISO(),
        paymentSource,
        paidByUid: payer?.uid,
        paidByName: payer?.name,
        projectId: project?.id,
        projectName: project?.name,
        vendor: vendor.trim() || undefined,
        receiptRef: receiptRef.trim() || undefined,
        receiptUrl: receiptUrl.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.heading}>Expenses</Text>
            <Text style={styles.sub}>Company Paid vs Out-of-Pocket</Text>
          </View>
          <SmallButton
            title="Submit"
            variant="cyan"
            icon={<Plus size={14} color={COLORS.cyan} />}
            onPress={openModal}
          />
        </View>

        {/* KPI strip */}
        <View style={styles.grid}>
          <Card highlight style={styles.gridItem}>
            <Text style={styles.kpiLabel}>CO. BALANCE</Text>
            <Text style={[styles.kpiVal, { color: COLORS.cyan }]}>
              {formatLKR(finance.companyBalance)}
            </Text>
          </Card>
          <Card style={styles.gridItem}>
            <Text style={styles.kpiLabel}>STILL OWED</Text>
            <Text style={[styles.kpiVal, { color: COLORS.amber }]}>
              {formatLKR(finance.unreimbursedPersonalExpenses)}
            </Text>
          </Card>
          <Card style={styles.gridItem}>
            <Text style={styles.kpiLabel}>COMPANY PAID</Text>
            <Text style={[styles.kpiVal, { color: COLORS.blue }]}>
              {formatLKR(finance.companyPaidExpenses)}
            </Text>
          </Card>
          <Card style={styles.gridItem}>
            <Text style={styles.kpiLabel}>OUT-OF-POCKET</Text>
            <Text style={[styles.kpiVal, { color: COLORS.fuchsia }]}>
              {formatLKR(finance.personalApprovedExpenses)}
            </Text>
          </Card>
        </View>

        {/* Filters */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
          {[
            { id: "all", label: `All (${expenses.length})` },
            { id: "pending", label: "Pending" },
            { id: "owed", label: "Needs Payback" },
            { id: "company", label: "Company" },
            { id: "personal", label: "Personal" },
          ].map((c) => (
            <Chip key={c.id} label={c.label} active={filter === c.id} onPress={() => setFilter(c.id)} />
          ))}
        </ScrollView>

        {visible.length === 0 ? (
          <EmptyState title="No expenses" subtitle="Tap Submit to record a new expense." />
        ) : (
          visible.map((exp) => {
            const isPersonal = exp.paymentSource === "personal";
            const check = canReviewExpense(user, exp);
            return (
              <Card key={exp.id} style={{ marginBottom: 10 }}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.title}>{exp.title}</Text>
                    <View style={styles.badgeRow}>
                      <Badge status={exp.status} />
                      <Badge status={isPersonal ? "personal" : "company"} />
                      {isPersonal && exp.reimbursed && <Badge status="reimbursed" />}
                    </View>
                  </View>
                  <Text style={styles.amt}>{formatLKR(exp.amount)}</Text>
                </View>

                <Text style={styles.meta}>
                  {formatDate(exp.date)} · {exp.category} ·{" "}
                  {isPersonal
                    ? `Paid by ${exp.paidByName || exp.submittedByName}`
                    : "Company Funds"}
                  {exp.projectName ? ` · ${exp.projectName}` : ""}
                </Text>

                {exp.notes ? <Text style={styles.notes}>{exp.notes}</Text> : null}
                {exp.reviewedByName ? (
                  <Text style={styles.meta}>
                    {exp.status === "approved" ? "Approved" : "Rejected"} by {exp.reviewedByName}
                    {exp.reimbursedByName ? ` · Reimbursed by ${exp.reimbursedByName}` : ""}
                  </Text>
                ) : null}

                <View style={styles.actions}>
                  {exp.receiptUrl && /^https?:\/\//i.test(exp.receiptUrl) && (
                    <SmallButton
                      title="Receipt"
                      variant="cyan"
                      icon={<ExternalLink size={12} color={COLORS.cyan} />}
                      onPress={() => Linking.openURL(exp.receiptUrl!)}
                    />
                  )}
                  {exp.status === "pending" && check.allowed && (
                    <>
                      <SmallButton
                        title="Approve"
                        variant="emerald"
                        icon={<CheckCircle2 size={12} color={COLORS.emerald} />}
                        onPress={() => reviewExpense(exp, "approved")}
                      />
                      <SmallButton
                        title="Reject"
                        variant="rose"
                        icon={<XCircle size={12} color={COLORS.rose} />}
                        onPress={() => reviewExpense(exp, "rejected")}
                      />
                    </>
                  )}
                  {exp.status === "approved" && isPersonal && canReimburse && (
                    <SmallButton
                      title={exp.reimbursed ? "Undo Paid Back" : "Mark Reimbursed"}
                      variant={exp.reimbursed ? "neutral" : "teal"}
                      icon={<HandCoins size={12} color={exp.reimbursed ? COLORS.textMuted : COLORS.teal} />}
                      onPress={() => markExpenseReimbursed(exp, !exp.reimbursed)}
                    />
                  )}
                  {user?.role === "ceo" && (
                    <SmallButton
                      title="Delete"
                      variant="rose"
                      icon={<Trash2 size={12} color={COLORS.rose} />}
                      onPress={() =>
                        Alert.alert("Delete expense?", exp.title, [
                          { text: "Cancel", style: "cancel" },
                          { text: "Delete", style: "destructive", onPress: () => deleteExpense(exp.id) },
                        ])
                      }
                    />
                  )}
                </View>
                {exp.status === "pending" && !check.allowed && (
                  <Text style={styles.reason}>{check.reason}</Text>
                )}
              </Card>
            );
          })
        )}
      </ScrollView>

      <FormModal visible={open} title="Submit Expense" onClose={() => setOpen(false)}>
        <OptionPicker
          label="Paid From *"
          value={paymentSource}
          onChange={setPaymentSource}
          options={[
            { value: "company", label: "Company Funds" },
            { value: "personal", label: "Out-of-Pocket (Personal)" },
          ]}
        />
        {paymentSource === "personal" && approvedUsers.length > 0 && (
          <OptionPicker
            label="Who Paid? *"
            value={paidByUid}
            onChange={setPaidByUid}
            options={approvedUsers.map((u) => ({ value: u.uid, label: u.name }))}
          />
        )}
        <Field label="Title *" value={title} onChangeText={setTitle} placeholder="e.g., Hosting / Travel" />
        <Field
          label="Amount (LKR) *"
          value={amount}
          onChangeText={setAmount}
          keyboardType="numeric"
          placeholder="0"
        />
        <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} />
        <OptionPicker
          label="Category"
          value={category}
          onChange={setCategory}
          options={CATEGORIES.map((c) => ({ value: c, label: c.charAt(0).toUpperCase() + c.slice(1) }))}
        />
        {projects.length > 0 && (
          <OptionPicker
            label="Linked Project (optional)"
            value={projectId}
            onChange={setProjectId}
            options={[
              { value: "", label: "General" },
              ...projects.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
        )}
        <Field label="Vendor" value={vendor} onChangeText={setVendor} />
        <Field label="Receipt / Bill Ref #" value={receiptRef} onChangeText={setReceiptRef} />
        <Field
          label="Receipt Link (Google Drive / URL)"
          value={receiptUrl}
          onChangeText={setReceiptUrl}
          autoCapitalize="none"
          placeholder="https://drive.google.com/file/d/..."
        />
        <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
        <PrimaryButton
          title={saving ? "Submitting…" : "Submit Expense"}
          onPress={handleSave}
          disabled={saving}
        />
      </FormModal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "transparent" },
  content: { padding: 16, paddingBottom: 104 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  heading: { color: COLORS.text, fontSize: 22, fontWeight: "800" },
  sub: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 14 },
  gridItem: { width: "48.3%" },
  kpiLabel: { color: COLORS.textMuted, fontSize: 10, fontWeight: "700" },
  kpiVal: { fontSize: 15, fontWeight: "800", marginTop: 4 },
  chips: { marginVertical: 14 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  title: { color: COLORS.text, fontSize: 15, fontWeight: "700" },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  amt: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  meta: { color: COLORS.textMuted, fontSize: 11, marginTop: 8 },
  notes: { color: "#cbd5e1", fontSize: 12, marginTop: 4 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  reason: { color: COLORS.textDim, fontSize: 11, marginTop: 6 },
});
