import React, { useEffect, useState } from "react";
import { Alert, Linking, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { CreditCard, Mail, MessageCircle, Plus, Share2 } from "lucide-react-native";
import {
  Badge,
  Card,
  EmptyState,
  Field,
  FormModal,
  OptionPicker,
  PrimaryButton,
  SmallButton,
} from "../components/UI";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import {
  buildInvoiceMessage,
  formatDate,
  formatLKR,
  formatPhoneForWhatsApp,
  todayISO,
} from "../lib/format";
import { COMPANY_INFO, hasPermission } from "../lib/rbac";
import { COLORS } from "../lib/theme";
import type { Invoice } from "../lib/types";

export function InvoicesScreen({
  prefill,
  onClearPrefill,
}: {
  prefill: { projectId: string; milestoneId?: string } | null;
  onClearPrefill: () => void;
}) {
  const { user } = useAuth();
  const { invoices, clients, projects, addInvoice, recordInvoicePayment } = useData();
  const canEdit = hasPermission(user?.role, "manage_invoices");

  const [openCreate, setOpenCreate] = useState(false);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [clientId, setClientId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState(todayISO());
  const [notes, setNotes] = useState("");

  const [payTarget, setPayTarget] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState("");

  useEffect(() => {
    if (!prefill || !canEdit) return;
    const project = projects.find((p) => p.id === prefill.projectId);
    if (!project) return;
    const ms = prefill.milestoneId
      ? project.milestones.find((m) => m.id === prefill.milestoneId)
      : undefined;
    setInvoiceNumber(
      `RDK-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(3, "0")}`
    );
    setClientId(project.clientId);
    setProjectId(project.id);
    setDescription(ms ? ms.title : `${project.name} — Project Fee`);
    setAmount(String(ms ? ms.amount : project.totalBudget));
    setDueDate(ms?.dueDate || todayISO());
    setNotes("");
    setOpenCreate(true);
    onClearPrefill();
  }, [canEdit, invoices.length, onClearPrefill, prefill, projects]);

  const openNew = () => {
    if (clients.length === 0) {
      Alert.alert("Add a client first", "Go to More → Clients and add a client first.");
      return;
    }
    setInvoiceNumber(
      `RDK-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(3, "0")}`
    );
    setClientId(clients[0]?.id ?? "");
    setProjectId("");
    setDescription("");
    setAmount("");
    setDueDate(todayISO());
    setNotes("");
    setOpenCreate(true);
  };

  const handleCreate = async () => {
    const client = clients.find((c) => c.id === clientId);
    const total = Number(amount);
    if (!client || !description.trim() || !total || total <= 0) {
      Alert.alert("Missing fields", "Select a client and enter description & amount.");
      return;
    }
    const project = projects.find((p) => p.id === projectId);
    await addInvoice({
      invoiceNumber: invoiceNumber.trim(),
      clientId: client.id,
      clientName: client.companyName || client.name,
      projectId: project?.id,
      projectName: project?.name,
      items: [{ description: description.trim(), quantity: 1, unitPrice: total }],
      subtotal: total,
      tax: 0,
      total,
      amountPaid: 0,
      issueDate: todayISO(),
      dueDate: dueDate.trim() || todayISO(),
      status: "sent",
      notes: notes.trim() || undefined,
    });
    setOpenCreate(false);
  };

  const handlePay = async () => {
    if (!payTarget) return;
    const num = Number(payAmount);
    if (!num || num <= 0) return;
    await recordInvoicePayment(payTarget, num);
    setPayTarget(null);
  };

  const sendWhatsApp = (inv: Invoice) => {
    const client = clients.find((c) => c.id === inv.clientId);
    const phone = formatPhoneForWhatsApp(client?.phone);
    const text = encodeURIComponent(buildInvoiceMessage(inv));
    const url = phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
    Linking.openURL(url);
  };

  const sendEmail = (inv: Invoice) => {
    const client = clients.find((c) => c.id === inv.clientId);
    const subject = encodeURIComponent(`Invoice ${inv.invoiceNumber} — ${COMPANY_INFO.legalName}`);
    const body = encodeURIComponent(buildInvoiceMessage(inv));
    Linking.openURL(`mailto:${encodeURIComponent(client?.email ?? "")}?subject=${subject}&body=${body}`);
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.heading}>Invoices</Text>
            <Text style={styles.sub}>
              {canEdit ? "Create, record payments & send" : "Read-only view"}
            </Text>
          </View>
          {canEdit && (
            <SmallButton
              title="New"
              variant="cyan"
              icon={<Plus size={14} color={COLORS.cyan} />}
              onPress={openNew}
            />
          )}
        </View>

        {invoices.length === 0 ? (
          <View style={{ marginTop: 14 }}>
            <EmptyState title="No invoices yet" subtitle="Create an invoice from Projects or tap New." />
          </View>
        ) : (
          invoices.map((inv) => {
            const balance = Math.max(0, inv.total - inv.amountPaid);
            return (
              <Card key={inv.id} style={{ marginTop: 12 }}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.title}>{inv.invoiceNumber}</Text>
                    <Text style={styles.subLine}>
                      {inv.clientName}
                      {inv.projectName ? ` · ${inv.projectName}` : ""}
                    </Text>
                  </View>
                  <Badge status={inv.status} />
                </View>

                <View style={styles.amtRow}>
                  <View>
                    <Text style={styles.lbl}>Total</Text>
                    <Text style={styles.val}>{formatLKR(inv.total)}</Text>
                  </View>
                  <View>
                    <Text style={styles.lbl}>Paid</Text>
                    <Text style={[styles.val, { color: COLORS.emerald }]}>
                      {formatLKR(inv.amountPaid)}
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={styles.lbl}>Balance</Text>
                    <Text style={[styles.val, { color: balance > 0 ? COLORS.amber : COLORS.emerald }]}>
                      {formatLKR(balance)}
                    </Text>
                  </View>
                </View>
                <Text style={styles.due}>
                  Issued {formatDate(inv.issueDate)} · Due {formatDate(inv.dueDate)}
                </Text>

                <View style={styles.actions}>
                  {canEdit && balance > 0 && (
                    <SmallButton
                      title="Record Payment"
                      variant="emerald"
                      icon={<CreditCard size={12} color={COLORS.emerald} />}
                      onPress={() => {
                        setPayTarget(inv);
                        setPayAmount(String(balance));
                      }}
                    />
                  )}
                  <SmallButton
                    title="WhatsApp"
                    variant="teal"
                    icon={<MessageCircle size={12} color={COLORS.teal} />}
                    onPress={() => sendWhatsApp(inv)}
                  />
                  <SmallButton
                    title="Email"
                    variant="cyan"
                    icon={<Mail size={12} color={COLORS.cyan} />}
                    onPress={() => sendEmail(inv)}
                  />
                  <SmallButton
                    title="Share"
                    variant="neutral"
                    icon={<Share2 size={12} color={COLORS.textMuted} />}
                    onPress={() => Share.share({ message: buildInvoiceMessage(inv) })}
                  />
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      <FormModal visible={openCreate} title="Create Invoice" onClose={() => setOpenCreate(false)}>
        <Field label="Invoice # *" value={invoiceNumber} onChangeText={setInvoiceNumber} />
        <OptionPicker
          label="Client *"
          value={clientId}
          onChange={(v) => {
            setClientId(v);
            setProjectId("");
          }}
          options={clients.map((c) => ({ value: c.id, label: c.companyName || c.name }))}
        />
        {projects.filter((p) => !clientId || p.clientId === clientId).length > 0 && (
          <OptionPicker
            label="Project (optional)"
            value={projectId}
            onChange={setProjectId}
            options={[
              { value: "", label: "None" },
              ...projects
                .filter((p) => !clientId || p.clientId === clientId)
                .map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
        )}
        <Field
          label="Description / Milestone *"
          value={description}
          onChangeText={setDescription}
          placeholder="e.g., Milestone 1 — Scope & Design"
        />
        <Field
          label="Amount (LKR) *"
          value={amount}
          onChangeText={setAmount}
          keyboardType="numeric"
        />
        <Field label="Due Date (YYYY-MM-DD)" value={dueDate} onChangeText={setDueDate} />
        <Field label="Notes / Bank Info" value={notes} onChangeText={setNotes} multiline />
        <PrimaryButton title="Create Invoice" onPress={handleCreate} />
      </FormModal>

      <FormModal
        visible={Boolean(payTarget)}
        title={`Record Payment · ${payTarget?.invoiceNumber ?? ""}`}
        subtitle={
          payTarget
            ? `Balance: ${formatLKR(Math.max(0, payTarget.total - payTarget.amountPaid))}`
            : undefined
        }
        onClose={() => setPayTarget(null)}
      >
        <Field
          label="Payment Amount (LKR) *"
          value={payAmount}
          onChangeText={setPayAmount}
          keyboardType="numeric"
        />
        <PrimaryButton
          title="Save Payment"
          onPress={handlePay}
          color={COLORS.emeraldStrong}
          textColor={COLORS.darkText}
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
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  title: { color: COLORS.text, fontSize: 15, fontWeight: "700" },
  subLine: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  amtRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  lbl: { color: COLORS.textDim, fontSize: 10, textTransform: "uppercase" },
  val: { color: COLORS.text, fontSize: 13, fontWeight: "700", marginTop: 2 },
  due: { color: COLORS.textDim, fontSize: 11, marginTop: 8 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
});
