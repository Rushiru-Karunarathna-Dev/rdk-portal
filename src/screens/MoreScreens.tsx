import React, { useState } from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  Inbox,
  Landmark,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react-native";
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
import { computeCompanyFinance } from "../lib/finance";
import { formatDate, formatDateTime, formatLKR, todayISO } from "../lib/format";
import { COMPANY_INFO, hasPermission, ROLE_LABELS } from "../lib/rbac";
import { COLORS } from "../lib/theme";
import type {
  DocumentCategory,
  DocumentType,
  InquiryChannel,
  InvestmentType,
  PaymentMethod,
  UserProfile,
  UserRole,
} from "../lib/types";

function SubHeader({
  title,
  onBack,
  right,
}: {
  title: string;
  onBack: () => void;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.subHeader}>
      <Pressable onPress={onBack} style={styles.backBtn} hitSlop={10}>
        <ArrowLeft size={20} color={COLORS.text} />
      </Pressable>
      <Text style={styles.subHeaderTitle}>{title}</Text>
      {right ?? <View style={{ width: 32 }} />}
    </View>
  );
}

/* ==================== MORE MENU ==================== */
export function MoreMenuScreen({ onOpen }: { onOpen: (screen: string) => void }) {
  const { user, signOut } = useAuth();
  const { users } = useData();
  if (!user) return null;

  const pendingCount = users.filter((u) => u.status === "pending").length;

  const rows: {
    id: string;
    label: string;
    sub: string;
    icon: React.ReactNode;
    show: boolean;
    badge?: number;
  }[] = [
    {
      id: "inquiries",
      label: "Inquiries & Leads",
      sub: "Track WhatsApp, web & email leads",
      icon: <Inbox size={18} color={COLORS.cyan} />,
      show: hasPermission(user.role, "manage_inquiries"),
    },
    {
      id: "clients",
      label: "Clients",
      sub: "Client directory & contacts",
      icon: <Building2 size={18} color={COLORS.blue} />,
      show: hasPermission(user.role, "view_clients"),
    },
    {
      id: "investments",
      label: "Capital & Investments",
      sub: "Founder capital, investments & loans",
      icon: <Landmark size={18} color={COLORS.emerald} />,
      show: hasPermission(user.role, "view_investments"),
    },
    {
      id: "documents",
      label: "Docs & Sheets",
      sub: "Shared Google Docs, Sheets & Drive links",
      icon: <FolderOpen size={18} color={COLORS.amber} />,
      show: hasPermission(user.role, "view_documents"),
    },
    {
      id: "team",
      label: "Team & Approvals",
      sub: "Approve Gmail logins & assign roles",
      icon: <Users size={18} color={COLORS.cyan} />,
      show: hasPermission(user.role, "manage_team"),
      badge: pendingCount,
    },
    {
      id: "audit",
      label: "Audit Log",
      sub: "Activity history (CEO only)",
      icon: <ShieldCheck size={18} color={COLORS.textMuted} />,
      show: hasPermission(user.role, "view_audit"),
    },
  ];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>More</Text>
      <Card style={{ marginTop: 12 }}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{user.name}</Text>
            <Text style={styles.userEmail}>{user.email}</Text>
            <Text style={styles.userTitle}>{user.title}</Text>
          </View>
          <Badge status={user.role} />
        </View>
      </Card>

      <View style={{ marginTop: 14, gap: 8 }}>
        {rows
          .filter((r) => r.show)
          .map((r) => (
            <Pressable key={r.id} onPress={() => onOpen(r.id)} style={styles.menuRow}>
              <View style={styles.menuIcon}>{r.icon}</View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuLabel}>{r.label}</Text>
                <Text style={styles.menuSub}>{r.sub}</Text>
              </View>
              {r.badge ? (
                <View style={styles.countPill}>
                  <Text style={styles.countText}>{r.badge}</Text>
                </View>
              ) : null}
              <ChevronRight size={16} color={COLORS.textDim} />
            </Pressable>
          ))}

        <Pressable
          onPress={() => Linking.openURL(COMPANY_INFO.googleSheetUrl)}
          style={[styles.menuRow, { borderColor: COLORS.emeraldBorder }]}
        >
          <View style={[styles.menuIcon, { backgroundColor: COLORS.emeraldBg }]}>
            <FileSpreadsheet size={18} color={COLORS.emerald} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.menuLabel, { color: COLORS.emerald }]}>Open Main Google Sheet</Text>
            <Text style={styles.menuSub}>Opens in Google Sheets app</Text>
          </View>
          <ExternalLink size={15} color={COLORS.emerald} />
        </Pressable>
      </View>

      <Pressable
        onPress={() =>
          Alert.alert("Sign out?", "You can sign back in with Google anytime.", [
            { text: "Cancel", style: "cancel" },
            { text: "Sign Out", style: "destructive", onPress: signOut },
          ])
        }
        style={styles.signOutBtn}
      >
        <LogOut size={16} color={COLORS.rose} />
        <Text style={styles.signOutText}>Sign Out</Text>
      </Pressable>
      <Text style={styles.legal}>{COMPANY_INFO.legalName} · {COMPANY_INFO.location}</Text>
    </ScrollView>
  );
}

/* ==================== INQUIRIES ==================== */
export function InquiriesScreen({ onBack }: { onBack: () => void }) {
  const { inquiries, addInquiry, convertInquiryToClient } = useData();
  const [open, setOpen] = useState(false);
  const [prospectName, setProspectName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [contact, setContact] = useState("");
  const [channel, setChannel] = useState<InquiryChannel>("whatsapp");
  const [summary, setSummary] = useState("");
  const [budget, setBudget] = useState("");

  const handleAdd = async () => {
    if (!prospectName.trim() || !contact.trim() || !summary.trim()) {
      Alert.alert("Missing fields", "Enter name, contact, and summary.");
      return;
    }
    await addInquiry({
      prospectName: prospectName.trim(),
      companyName: companyName.trim(),
      contact: contact.trim(),
      channel,
      summary: summary.trim(),
      estimatedBudget: budget ? Number(budget) : undefined,
      status: "new",
    });
    setProspectName("");
    setCompanyName("");
    setContact("");
    setSummary("");
    setBudget("");
    setOpen(false);
  };

  return (
    <View style={styles.root}>
      <SubHeader
        title="Inquiries & Leads"
        onBack={onBack}
        right={
          <SmallButton
            title="Add"
            variant="cyan"
            icon={<Plus size={13} color={COLORS.cyan} />}
            onPress={() => setOpen(true)}
          />
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        {inquiries.length === 0 ? (
          <EmptyState title="No inquiries yet" />
        ) : (
          inquiries.map((inq) => (
            <Card key={inq.id} style={{ marginBottom: 10 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.itemTitle}>{inq.companyName || inq.prospectName}</Text>
                <Badge status={inq.status} />
              </View>
              <Text style={styles.meta}>
                {inq.prospectName} · {inq.contact} · {inq.channel}
              </Text>
              <Text style={styles.body}>{inq.summary}</Text>
              {inq.estimatedBudget ? (
                <Text style={styles.meta}>Est: {formatLKR(inq.estimatedBudget)}</Text>
              ) : null}
              {inq.status !== "won" && (
                <View style={{ marginTop: 10, alignSelf: "flex-start" }}>
                  <SmallButton
                    title="Convert to Client"
                    variant="emerald"
                    icon={<UserPlus size={12} color={COLORS.emerald} />}
                    onPress={() => convertInquiryToClient(inq)}
                  />
                </View>
              )}
            </Card>
          ))
        )}
      </ScrollView>
      <FormModal visible={open} title="New Inquiry" onClose={() => setOpen(false)}>
        <Field label="Prospect Name *" value={prospectName} onChangeText={setProspectName} />
        <Field label="Company" value={companyName} onChangeText={setCompanyName} />
        <Field label="Phone / Email *" value={contact} onChangeText={setContact} />
        <OptionPicker
          label="Channel"
          value={channel}
          onChange={setChannel}
          options={[
            { value: "whatsapp", label: "WhatsApp" },
            { value: "website", label: "Website" },
            { value: "email", label: "Email" },
            { value: "facebook", label: "Facebook" },
            { value: "referral", label: "Referral" },
          ]}
        />
        <Field label="Summary *" value={summary} onChangeText={setSummary} multiline />
        <Field label="Est. Budget (LKR)" value={budget} onChangeText={setBudget} keyboardType="numeric" />
        <PrimaryButton title="Save Inquiry" onPress={handleAdd} />
      </FormModal>
    </View>
  );
}

/* ==================== CLIENTS ==================== */
export function ClientsScreen({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const { clients, addClient } = useData();
  const canEdit = hasPermission(user?.role, "manage_clients");

  const [open, setOpen] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const handleAdd = async () => {
    if (!companyName.trim() || !name.trim()) {
      Alert.alert("Missing fields", "Enter company name and contact person.");
      return;
    }
    await addClient({
      companyName: companyName.trim(),
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
    });
    setCompanyName("");
    setName("");
    setPhone("");
    setEmail("");
    setOpen(false);
  };

  return (
    <View style={styles.root}>
      <SubHeader
        title="Clients"
        onBack={onBack}
        right={
          canEdit ? (
            <SmallButton
              title="Add"
              variant="cyan"
              icon={<Plus size={13} color={COLORS.cyan} />}
              onPress={() => setOpen(true)}
            />
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        {clients.length === 0 ? (
          <EmptyState title="No clients yet" />
        ) : (
          clients.map((c) => (
            <Card key={c.id} style={{ marginBottom: 10 }}>
              <Text style={styles.itemTitle}>{c.companyName || c.name}</Text>
              <Text style={styles.meta}>{c.name}</Text>
              {c.phone ? <Text style={styles.body}>{c.phone}</Text> : null}
              {c.email ? <Text style={styles.body}>{c.email}</Text> : null}
            </Card>
          ))
        )}
      </ScrollView>
      <FormModal visible={open} title="Add Client" onClose={() => setOpen(false)}>
        <Field label="Company Name *" value={companyName} onChangeText={setCompanyName} />
        <Field label="Contact Person *" value={name} onChangeText={setName} />
        <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" />
        <PrimaryButton title="Save Client" onPress={handleAdd} />
      </FormModal>
    </View>
  );
}

/* ==================== INVESTMENTS ==================== */
export function InvestmentsScreen({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const { investments, invoices, expenses, users, addInvestment, deleteInvestment } = useData();
  const canEdit = hasPermission(user?.role, "manage_investments");
  const finance = computeCompanyFinance(investments, invoices, expenses);
  const approvedUsers = users.filter((u) => u.status === "approved" && u.active);

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [investorUid, setInvestorUid] = useState("");
  const [externalName, setExternalName] = useState("");
  const [type, setType] = useState<InvestmentType>("capital");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("bank");
  const [reference, setReference] = useState("");

  const handleAdd = async () => {
    const member = approvedUsers.find((u) => u.uid === investorUid);
    const investorName = member ? member.name : externalName.trim();
    const num = Number(amount);
    if (!title.trim() || !investorName || !num || num <= 0) {
      Alert.alert("Missing fields", "Enter title, investor name, and valid amount.");
      return;
    }
    await addInvestment({
      title: title.trim(),
      investorName,
      investorUid: member?.uid,
      type,
      amount: num,
      date: todayISO(),
      method,
      reference: reference.trim() || undefined,
    });
    setOpen(false);
  };

  return (
    <View style={styles.root}>
      <SubHeader
        title="Capital & Investments"
        onBack={onBack}
        right={
          canEdit ? (
            <SmallButton
              title="Add"
              variant="cyan"
              icon={<Plus size={13} color={COLORS.cyan} />}
              onPress={() => {
                setTitle("");
                setInvestorUid(approvedUsers[0]?.uid ?? "");
                setExternalName("");
                setType("capital");
                setAmount("");
                setMethod("bank");
                setReference("");
                setOpen(true);
              }}
            />
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Card highlight style={{ marginBottom: 12 }}>
          <Text style={styles.kpiLabel}>TOTAL INVESTED / CAPITAL</Text>
          <Text style={[styles.kpiBig, { color: COLORS.emerald }]}>
            {formatLKR(finance.totalInvestments)}
          </Text>
          <Text style={styles.meta}>
            Company Balance: {formatLKR(finance.companyBalance)}
          </Text>
        </Card>
        {investments.length === 0 ? (
          <EmptyState title="No investments yet" />
        ) : (
          investments.map((item) => (
            <Card key={item.id} style={{ marginBottom: 10 }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  <Text style={styles.meta}>
                    {item.investorName} · {formatDate(item.date)} · {item.method}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  <Text style={{ color: COLORS.emerald, fontWeight: "800", fontSize: 14 }}>
                    +{formatLKR(item.amount)}
                  </Text>
                  <Badge status={item.type} />
                </View>
              </View>
              {canEdit && (
                <View style={{ marginTop: 8, alignSelf: "flex-end" }}>
                  <SmallButton
                    title="Delete"
                    variant="rose"
                    icon={<Trash2 size={12} color={COLORS.rose} />}
                    onPress={() =>
                      Alert.alert("Delete entry?", item.title, [
                        { text: "Cancel", style: "cancel" },
                        { text: "Delete", style: "destructive", onPress: () => deleteInvestment(item.id) },
                      ])
                    }
                  />
                </View>
              )}
            </Card>
          ))
        )}
      </ScrollView>
      <FormModal visible={open} title="Add Capital / Investment" onClose={() => setOpen(false)}>
        <Field label="Title *" value={title} onChangeText={setTitle} placeholder="e.g., Initial Capital" />
        {approvedUsers.length > 0 && (
          <OptionPicker
            label="Member (or pick External)"
            value={investorUid}
            onChange={setInvestorUid}
            options={[
              ...approvedUsers.map((u) => ({ value: u.uid, label: u.name })),
              { value: "__ext__", label: "External" },
            ]}
          />
        )}
        {(!investorUid || investorUid === "__ext__") && (
          <Field label="External Investor Name *" value={externalName} onChangeText={setExternalName} />
        )}
        <OptionPicker
          label="Type"
          value={type}
          onChange={setType}
          options={[
            { value: "capital", label: "Founder Capital" },
            { value: "investment", label: "Investment" },
            { value: "loan", label: "Loan" },
          ]}
        />
        <Field label="Amount (LKR) *" value={amount} onChangeText={setAmount} keyboardType="numeric" />
        <OptionPicker
          label="Method"
          value={method}
          onChange={setMethod}
          options={[
            { value: "bank", label: "Bank" },
            { value: "cash", label: "Cash" },
            { value: "other", label: "Other" },
          ]}
        />
        <Field label="Slip / Ref #" value={reference} onChangeText={setReference} />
        <PrimaryButton title="Save Entry" onPress={handleAdd} />
      </FormModal>
    </View>
  );
}

/* ==================== DOCS & SHEETS ==================== */
export function DocumentsScreen({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const { documents, addDocument, deleteDocument } = useData();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [type, setType] = useState<DocumentType>("doc");
  const [category, setCategory] = useState<DocumentCategory>("general");

  const handleUrl = (v: string) => {
    setUrl(v);
    if (v.includes("docs.google.com/spreadsheets/")) setType("sheet");
    else if (v.includes("docs.google.com/document/")) setType("doc");
  };

  const handleAdd = async () => {
    const clean = url.trim();
    if (!title.trim() || !/^https?:\/\//i.test(clean)) {
      Alert.alert("Invalid link", "Enter a title and valid https:// Google Doc/Sheet URL.");
      return;
    }
    await addDocument({ title: title.trim(), url: clean, type, category });
    setTitle("");
    setUrl("");
    setOpen(false);
  };

  return (
    <View style={styles.root}>
      <SubHeader
        title="Docs & Sheets"
        onBack={onBack}
        right={
          <SmallButton
            title="Add"
            variant="cyan"
            icon={<Plus size={13} color={COLORS.cyan} />}
            onPress={() => setOpen(true)}
          />
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        {documents.length === 0 ? (
          <EmptyState title="No shared docs yet" subtitle="Add Google Docs or Sheets links here." />
        ) : (
          documents.map((d) => {
            const canDel = user?.role === "ceo" || user?.uid === d.addedByUid;
            return (
              <Card key={d.id} style={{ marginBottom: 10 }}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.itemTitle, { flex: 1 }]}>{d.title}</Text>
                  <Badge status={d.type} />
                </View>
                <Text style={styles.meta}>
                  {d.category} · Added by {d.addedByName} · {formatDate(d.createdAt)}
                </Text>
                <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                  {/^https?:\/\//i.test(d.url) && (
                    <SmallButton
                      title="Open"
                      variant="cyan"
                      icon={<ExternalLink size={12} color={COLORS.cyan} />}
                      onPress={() => Linking.openURL(d.url)}
                    />
                  )}
                  {canDel && (
                    <SmallButton
                      title="Remove"
                      variant="rose"
                      icon={<Trash2 size={12} color={COLORS.rose} />}
                      onPress={() => deleteDocument(d.id)}
                    />
                  )}
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>
      <FormModal visible={open} title="Add Doc / Sheet Link" onClose={() => setOpen(false)}>
        <Field label="Title *" value={title} onChangeText={setTitle} />
        <Field
          label="Google Doc / Sheet URL *"
          value={url}
          onChangeText={handleUrl}
          autoCapitalize="none"
          placeholder="https://docs.google.com/..."
        />
        <OptionPicker
          label="Type"
          value={type}
          onChange={setType}
          options={[
            { value: "doc", label: "Google Doc" },
            { value: "sheet", label: "Google Sheet" },
            { value: "other", label: "Other" },
          ]}
        />
        <OptionPicker
          label="Category"
          value={category}
          onChange={setCategory}
          options={[
            { value: "general", label: "General" },
            { value: "finance", label: "Finance" },
            { value: "project", label: "Project" },
            { value: "legal", label: "Legal" },
            { value: "meeting", label: "Meeting" },
            { value: "marketing", label: "Marketing" },
          ]}
        />
        <PrimaryButton title="Save Link" onPress={handleAdd} />
      </FormModal>
    </View>
  );
}

/* ==================== TEAM & APPROVALS (CEO) ==================== */
function PendingRow({
  profile,
  onApprove,
  onReject,
}: {
  profile: UserProfile;
  onApprove: (r: UserRole) => void;
  onReject: () => void;
}) {
  const [role, setRole] = useState<UserRole>("director");
  return (
    <Card style={{ marginBottom: 10, borderColor: COLORS.amberBorder }}>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1 }}>
          <Text style={styles.itemTitle}>{profile.name}</Text>
          <Text style={styles.meta}>{profile.email}</Text>
        </View>
        <Badge status="pending" />
      </View>
      <View style={{ marginTop: 10 }}>
        <OptionPicker
          label="Assign Role"
          value={role}
          onChange={setRole}
          options={[
            { value: "director", label: "Director" },
            { value: "accountant", label: "Accountant" },
            { value: "ceo", label: "CEO" },
          ]}
        />
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <SmallButton
          title="Approve"
          variant="emerald"
          icon={<CheckCircle2 size={12} color={COLORS.emerald} />}
          onPress={() => onApprove(role)}
        />
        <SmallButton
          title="Reject"
          variant="rose"
          icon={<XCircle size={12} color={COLORS.rose} />}
          onPress={onReject}
        />
      </View>
    </Card>
  );
}

export function TeamScreen({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const { users, approveUser, rejectUser, deleteUserProfile } = useData();
  const pending = users.filter((u) => u.status === "pending");
  const approved = users.filter((u) => u.status === "approved");

  return (
    <View style={styles.root}>
      <SubHeader title="Team & Approvals" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sec}>Pending Requests ({pending.length})</Text>
        {pending.length === 0 ? (
          <EmptyState title="No pending requests" subtitle="New Gmail logins appear here." />
        ) : (
          pending.map((p) => (
            <PendingRow
              key={p.uid}
              profile={p}
              onApprove={(r) => approveUser(p, r)}
              onReject={() => rejectUser(p)}
            />
          ))
        )}

        <Text style={[styles.sec, { marginTop: 18 }]}>Approved Team ({approved.length})</Text>
        {approved.map((u) => (
          <Card key={u.uid} style={{ marginBottom: 10 }}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>
                  {u.name} {u.uid === user?.uid ? "(You)" : ""}
                </Text>
                <Text style={styles.meta}>
                  {u.email} · {u.title}
                </Text>
              </View>
              <Badge status={u.role} />
            </View>
            {u.uid !== user?.uid && (
              <View style={{ marginTop: 8, alignSelf: "flex-end" }}>
                <SmallButton
                  title="Remove"
                  variant="rose"
                  icon={<Trash2 size={12} color={COLORS.rose} />}
                  onPress={() =>
                    Alert.alert("Remove user?", u.email, [
                      { text: "Cancel", style: "cancel" },
                      { text: "Remove", style: "destructive", onPress: () => deleteUserProfile(u.uid) },
                    ])
                  }
                />
              </View>
            )}
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}

/* ==================== AUDIT LOG (CEO) ==================== */
export function AuditScreen({ onBack }: { onBack: () => void }) {
  const { auditLogs } = useData();
  return (
    <View style={styles.root}>
      <SubHeader title="Audit Log" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content}>
        {auditLogs.length === 0 ? (
          <EmptyState title="No activity yet" />
        ) : (
          auditLogs.slice(0, 60).map((log) => (
            <Card key={log.id} style={{ marginBottom: 8, padding: 12 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.actionCode}>{log.action}</Text>
                <Text style={styles.time}>{formatDateTime(log.createdAt)}</Text>
              </View>
              <Text style={styles.body}>{log.details}</Text>
              <Text style={styles.meta}>
                {log.actorName} ({ROLE_LABELS[log.actorRole]})
              </Text>
            </Card>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "transparent" },
  content: { padding: 16, paddingBottom: 104 },
  heading: { color: COLORS.text, fontSize: 22, fontWeight: "800" },
  subHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  backBtn: { padding: 4 },
  subHeaderTitle: { color: COLORS.text, fontSize: 16, fontWeight: "700", flex: 1, marginLeft: 10 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 },
  userName: { color: COLORS.text, fontSize: 16, fontWeight: "700" },
  userEmail: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  userTitle: { color: COLORS.cyan, fontSize: 11, marginTop: 2 },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 13,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: { color: COLORS.text, fontSize: 14, fontWeight: "600" },
  menuSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 1 },
  countPill: {
    backgroundColor: COLORS.amber,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countText: { color: COLORS.darkText, fontSize: 11, fontWeight: "800" },
  signOutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    backgroundColor: COLORS.roseBg,
    borderRadius: 14,
    paddingVertical: 12,
    marginTop: 20,
  },
  signOutText: { color: COLORS.rose, fontSize: 13, fontWeight: "700" },
  legal: { color: COLORS.textDim, fontSize: 11, textAlign: "center", marginTop: 16 },
  itemTitle: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  meta: { color: COLORS.textMuted, fontSize: 11, marginTop: 3 },
  body: { color: "#cbd5e1", fontSize: 12, marginTop: 6 },
  kpiLabel: { color: COLORS.textMuted, fontSize: 10, fontWeight: "700" },
  kpiBig: { fontSize: 24, fontWeight: "800", marginTop: 6 },
  sec: { color: COLORS.text, fontSize: 14, fontWeight: "700", marginBottom: 10 },
  actionCode: { color: COLORS.cyan, fontSize: 11, fontWeight: "700" },
  time: { color: COLORS.textDim, fontSize: 10 },
});
