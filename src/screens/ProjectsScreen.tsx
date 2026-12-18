import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { FilePlus2, Plus } from "lucide-react-native";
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
import { formatDate, formatLKR, todayISO } from "../lib/format";
import { hasPermission } from "../lib/rbac";
import { COLORS } from "../lib/theme";
import type { MilestoneStatus, ProjectStage } from "../lib/types";

const STAGES: ProjectStage[] = ["discovery", "prototyping", "development", "handover", "completed"];

export function ProjectsScreen({
  onCreateInvoice,
}: {
  onCreateInvoice: (projectId: string, milestoneId?: string) => void;
}) {
  const { user } = useAuth();
  const { projects, clients, invoices, expenses, addProject, updateProject, addMilestone, updateMilestoneStatus } =
    useData();

  const canEdit = hasPermission(user?.role, "manage_projects");
  const canInvoice = hasPermission(user?.role, "manage_invoices");

  const [openProject, setOpenProject] = useState(false);
  const [name, setName] = useState("");
  const [clientId, setClientId] = useState("");
  const [budget, setBudget] = useState("");
  const [target, setTarget] = useState("");
  const [notes, setNotes] = useState("");

  const [msProjectId, setMsProjectId] = useState<string | null>(null);
  const [msTitle, setMsTitle] = useState("");
  const [msAmount, setMsAmount] = useState("");
  const [msDue, setMsDue] = useState(todayISO());

  const handleCreateProject = async () => {
    const client = clients.find((c) => c.id === clientId);
    if (!name.trim() || !client) {
      Alert.alert("Missing fields", "Enter a project name and select a client.");
      return;
    }
    await addProject({
      name: name.trim(),
      clientId: client.id,
      clientName: client.companyName || client.name,
      stage: "discovery",
      totalBudget: Number(budget) || 0,
      startDate: todayISO(),
      targetLaunchDate: target.trim() || undefined,
      demoNotes: notes.trim() || undefined,
      milestones: [],
    });
    setOpenProject(false);
  };

  const handleAddMilestone = async () => {
    if (!msProjectId || !msTitle.trim()) return;
    await addMilestone(msProjectId, {
      title: msTitle.trim(),
      amount: Number(msAmount) || 0,
      dueDate: msDue.trim() || todayISO(),
      status: "pending",
    });
    setMsTitle("");
    setMsAmount("");
    setMsProjectId(null);
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.heading}>Projects</Text>
            <Text style={styles.sub}>Price, received, costs &amp; milestones</Text>
          </View>
          {canEdit && (
            <SmallButton
              title="New"
              variant="cyan"
              icon={<Plus size={14} color={COLORS.cyan} />}
              onPress={() => {
                if (clients.length === 0) {
                  Alert.alert("Add a client first", "Go to More → Clients and add a client first.");
                  return;
                }
                setName("");
                setClientId(clients[0]?.id ?? "");
                setBudget("");
                setTarget("");
                setNotes("");
                setOpenProject(true);
              }}
            />
          )}
        </View>

        {projects.length === 0 ? (
          <View style={{ marginTop: 14 }}>
            <EmptyState title="No projects yet" subtitle="Create a client first, then add a project." />
          </View>
        ) : (
          projects.map((p) => {
            const received = invoices
              .filter((i) => i.projectId === p.id)
              .reduce((s, i) => s + i.amountPaid, 0);
            const costs = expenses
              .filter((e) => e.projectId === p.id && e.status === "approved")
              .reduce((s, e) => s + e.amount, 0);
            const remaining = Math.max(0, p.totalBudget - received);

            return (
              <Card key={p.id} style={{ marginTop: 12 }}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.title}>{p.name}</Text>
                    <Text style={styles.client}>{p.clientName}</Text>
                  </View>
                  <Badge status={p.stage} />
                </View>

                <View style={styles.statRow}>
                  <View style={styles.stat}>
                    <Text style={styles.statLbl}>Price</Text>
                    <Text style={styles.statVal}>{formatLKR(p.totalBudget)}</Text>
                  </View>
                  <View style={styles.stat}>
                    <Text style={styles.statLbl}>Received</Text>
                    <Text style={[styles.statVal, { color: COLORS.emerald }]}>
                      {formatLKR(received)}
                    </Text>
                  </View>
                  <View style={styles.stat}>
                    <Text style={styles.statLbl}>Remaining</Text>
                    <Text style={[styles.statVal, { color: COLORS.amber }]}>
                      {formatLKR(remaining)}
                    </Text>
                  </View>
                  <View style={styles.stat}>
                    <Text style={styles.statLbl}>Costs</Text>
                    <Text style={[styles.statVal, { color: COLORS.rose }]}>{formatLKR(costs)}</Text>
                  </View>
                </View>

                {canEdit && (
                  <View style={{ marginTop: 10 }}>
                    <OptionPicker
                      label="Stage"
                      value={p.stage}
                      onChange={(st) => updateProject(p.id, { stage: st })}
                      options={STAGES.map((s) => ({
                        value: s,
                        label: s === "handover" ? "Handover" : s.charAt(0).toUpperCase() + s.slice(1),
                      }))}
                    />
                  </View>
                )}

                <View style={styles.actions}>
                  {canInvoice && (
                    <SmallButton
                      title="Create Invoice"
                      variant="emerald"
                      icon={<FilePlus2 size={12} color={COLORS.emerald} />}
                      onPress={() => onCreateInvoice(p.id)}
                    />
                  )}
                  {canEdit && (
                    <SmallButton
                      title="Add Milestone"
                      variant="cyan"
                      icon={<Plus size={12} color={COLORS.cyan} />}
                      onPress={() => {
                        setMsTitle("");
                        setMsAmount("");
                        setMsDue(todayISO());
                        setMsProjectId(p.id);
                      }}
                    />
                  )}
                </View>

                {p.milestones.length > 0 && (
                  <View style={styles.msWrap}>
                    <Text style={styles.msHeading}>Milestones</Text>
                    {p.milestones.map((m) => (
                      <View key={m.id} style={styles.msRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.msTitle}>{m.title}</Text>
                          <Text style={styles.msSub}>
                            Due {formatDate(m.dueDate)} · {formatLKR(m.amount)}
                          </Text>
                        </View>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          {canInvoice && m.status !== "paid" && m.status !== "invoiced" && (
                            <SmallButton
                              title="Invoice"
                              variant="emerald"
                              onPress={() => onCreateInvoice(p.id, m.id)}
                            />
                          )}
                          <SmallButton
                            title={m.status.replace("_", " ")}
                            variant="neutral"
                            onPress={() => {
                              if (!canEdit) return;
                              const order: MilestoneStatus[] = [
                                "pending",
                                "in_progress",
                                "completed",
                                "invoiced",
                                "paid",
                              ];
                              const next = order[(order.indexOf(m.status) + 1) % order.length];
                              updateMilestoneStatus(p.id, m.id, next);
                            }}
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </Card>
            );
          })
        )}
      </ScrollView>

      <FormModal visible={openProject} title="New Project" onClose={() => setOpenProject(false)}>
        <Field label="Project Name *" value={name} onChangeText={setName} />
        <OptionPicker
          label="Client *"
          value={clientId}
          onChange={setClientId}
          options={clients.map((c) => ({ value: c.id, label: c.companyName || c.name }))}
        />
        <Field
          label="Total Price / Budget (LKR) *"
          value={budget}
          onChangeText={setBudget}
          keyboardType="numeric"
        />
        <Field label="Target Launch (YYYY-MM-DD)" value={target} onChangeText={setTarget} />
        <Field label="Scope / Demo Notes" value={notes} onChangeText={setNotes} multiline />
        <PrimaryButton title="Create Project" onPress={handleCreateProject} />
      </FormModal>

      <FormModal
        visible={Boolean(msProjectId)}
        title="Add Milestone"
        onClose={() => setMsProjectId(null)}
      >
        <Field label="Title *" value={msTitle} onChangeText={setMsTitle} placeholder="e.g., Phase 1" />
        <Field
          label="Amount (LKR) *"
          value={msAmount}
          onChangeText={setMsAmount}
          keyboardType="numeric"
        />
        <Field label="Due Date (YYYY-MM-DD)" value={msDue} onChangeText={setMsDue} />
        <PrimaryButton title="Add Milestone" onPress={handleAddMilestone} />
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
  title: { color: COLORS.text, fontSize: 16, fontWeight: "700" },
  client: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  statRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  stat: { width: "47%" },
  statLbl: { color: COLORS.textDim, fontSize: 10, textTransform: "uppercase" },
  statVal: { color: COLORS.text, fontSize: 13, fontWeight: "700", marginTop: 2 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  msWrap: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: COLORS.border },
  msHeading: { color: COLORS.textMuted, fontSize: 11, fontWeight: "700", marginBottom: 6 },
  msRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
    borderTopWidth: 1,
    borderColor: "rgba(30,41,59,0.5)",
  },
  msTitle: { color: COLORS.text, fontSize: 12, fontWeight: "600" },
  msSub: { color: COLORS.textMuted, fontSize: 11 },
});
