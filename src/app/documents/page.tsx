"use client";

import React, { useState } from "react";
import {
  Edit3,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Link2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { Modal } from "@/components/Modal";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { formatDate } from "@/lib/format";
import { ROLE_BADGE_STYLES, ROLE_LABELS } from "@/lib/rbac";
import type { DocumentCategory, DocumentType, SharedDocument } from "@/lib/types";

const CATEGORIES: DocumentCategory[] = [
  "general",
  "finance",
  "project",
  "legal",
  "meeting",
  "marketing",
];

function detectDocType(url: string): DocumentType {
  const lower = url.trim().toLowerCase();
  if (lower.includes("docs.google.com/spreadsheets/")) return "sheet";
  if (lower.includes("docs.google.com/document/")) return "doc";
  return "other";
}

function getEmbedUrl(doc: SharedDocument, mode: "view" | "edit"): string | null {
  const sheetMatch = doc.url
    .trim()
    .match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (sheetMatch) {
    return mode === "edit"
      ? `https://docs.google.com/spreadsheets/d/${sheetMatch[1]}/edit?rm=minimal`
      : `https://docs.google.com/spreadsheets/d/${sheetMatch[1]}/preview`;
  }
  const docMatch = doc.url
    .trim()
    .match(/^https:\/\/docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]+)/);
  if (docMatch) {
    return mode === "edit"
      ? `https://docs.google.com/document/d/${docMatch[1]}/edit?embedded=true`
      : `https://docs.google.com/document/d/${docMatch[1]}/preview`;
  }
  const driveMatch = doc.url
    .trim()
    .match(/^https:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveMatch) {
    return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
  }
  return null;
}

function DocIcon({ type }: { type: DocumentType }) {
  if (type === "sheet") {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
        <FileSpreadsheet className="h-5 w-5" />
      </div>
    );
  }
  if (type === "doc") {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
        <FileText className="h-5 w-5" />
      </div>
    );
  }
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
      <Link2 className="h-5 w-5" />
    </div>
  );
}

function DocumentsContent() {
  const { user } = useAuth();
  const { documents = [], projects = [], addDocument, deleteDocument } = useData();
  const isCEO = user?.role === "ceo";

  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [openCreate, setOpenCreate] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<SharedDocument | null>(null);
  const [previewMode, setPreviewMode] = useState<"view" | "edit">("view");

  // Form state
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [type, setType] = useState<DocumentType>("doc");
  const [category, setCategory] = useState<DocumentCategory>("general");
  const [projectId, setProjectId] = useState("");
  const [notes, setNotes] = useState("");

  const visible = documents.filter((d) => {
    if (typeFilter !== "all" && d.type !== typeFilter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      d.title.toLowerCase().includes(q) ||
      d.category.toLowerCase().includes(q) ||
      (d.projectName ?? "").toLowerCase().includes(q) ||
      (d.notes ?? "").toLowerCase().includes(q)
    );
  });

  const openNew = () => {
    setTitle("");
    setUrl("");
    setType("doc");
    setCategory("general");
    setProjectId("");
    setNotes("");
    setOpenCreate(true);
  };

  const handleUrlChange = (val: string) => {
    setUrl(val);
    const detected = detectDocType(val);
    if (detected !== "other") setType(detected);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = url.trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      window.alert("Please enter a valid URL starting with https://");
      return;
    }
    const project = projects.find((p) => p.id === projectId);
    await addDocument({
      title: title.trim(),
      url: cleanUrl,
      type,
      category,
      projectId: project?.id,
      projectName: project?.name,
      notes: notes.trim() || undefined,
    });
    setOpenCreate(false);
  };

  const effectiveMode: "view" | "edit" = isCEO ? previewMode : "view";
  const previewEmbed = previewDoc ? getEmbedUrl(previewDoc, effectiveMode) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Docs &amp; Sheets</h1>
          <p className="mt-1 text-sm text-slate-400">
            Save and preview shared Google Docs, Google Sheets, and Drive links for the team.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
        >
          <Plus className="h-4 w-4" /> Add Doc / Sheet Link
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: `All (${documents.length})` },
            {
              id: "doc",
              label: `Google Docs (${documents.filter((d) => d.type === "doc").length})`,
            },
            {
              id: "sheet",
              label: `Google Sheets (${documents.filter((d) => d.type === "sheet").length})`,
            },
            {
              id: "other",
              label: `Other (${documents.filter((d) => d.type === "other").length})`,
            },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setTypeFilter(f.id)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                typeFilter === f.id
                  ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-300"
                  : "border-slate-800 bg-[#0b162c] text-slate-400 hover:text-white"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search docs & sheets…"
            className="w-full rounded-xl border border-slate-700 bg-[#0b162c] py-2 pr-4 pl-10 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Grid */}
      {visible.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0b162c] p-12 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-600" />
          <p className="mt-3 text-sm font-medium text-slate-300">No shared documents yet</p>
          <p className="mt-1 text-xs text-slate-400">
            Click <strong>Add Doc / Sheet Link</strong> to save meeting notes, tax sheets,
            proposals, or contract templates here.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((d) => {
            const safeHref = /^https?:\/\//i.test(d.url) ? d.url : "#";
            const canPreview = Boolean(getEmbedUrl(d, "view"));
            const canDelete =
              isCEO || (user && d.addedByUid === user.uid && user.role !== "pending");
            return (
              <div
                key={d.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0b162c] p-5 transition hover:border-slate-700"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <DocIcon type={d.type} />
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-semibold text-white">{d.title}</h2>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] capitalize text-slate-300">
                            {d.type === "sheet"
                              ? "Google Sheet"
                              : d.type === "doc"
                                ? "Google Doc"
                                : "Drive / Link"}
                          </span>
                          <span className="rounded-md bg-slate-800/70 px-2 py-0.5 text-[10px] capitalize text-slate-400">
                            {d.category}
                          </span>
                        </div>
                      </div>
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Remove "${d.title}"?`)) deleteDocument(d.id);
                        }}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-300"
                        aria-label="Remove document"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {d.projectName && (
                    <p className="mt-3 text-xs text-cyan-300">Project: {d.projectName}</p>
                  )}
                  {d.notes && <p className="mt-2 line-clamp-2 text-xs text-slate-400">{d.notes}</p>}
                </div>

                <div className="mt-4 border-t border-slate-800 pt-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1.5 truncate">
                      {d.addedByName}
                      <span
                        className={`rounded-full border px-1.5 py-0 text-[9px] font-semibold uppercase ${
                          ROLE_BADGE_STYLES[d.addedByRole]
                        }`}
                      >
                        {ROLE_LABELS[d.addedByRole]}
                      </span>
                    </span>
                    <span className="shrink-0">{formatDate(d.createdAt)}</span>
                  </div>

                  <div className="mt-3 flex gap-2">
                    {canPreview && (
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewDoc(d);
                          setPreviewMode("view");
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#081224] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/40 hover:text-cyan-200"
                      >
                        <Eye className="h-3.5 w-3.5" /> Preview
                      </button>
                    )}
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
                    >
                      Open <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Doc/Sheet Modal */}
      <Modal
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        title="Add Google Doc / Sheet Link"
        subtitle="Remember to share the file in Google Drive with the team members who need access."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-slate-300">Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Board Meeting Notes / Tax Sheet 2027"
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Google Doc / Sheet URL *</label>
            <input
              type="url"
              required
              value={url}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder="https://docs.google.com/document/d/... or /spreadsheets/d/..."
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as DocumentType)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="doc">Google Doc</option>
                <option value="sheet">Google Sheet</option>
                <option value="other">Other Drive / Link</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm capitalize text-white focus:border-cyan-500 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Linked Project (optional)</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            >
              <option value="">General / Company-wide</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.clientName})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Notes (optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#060d1a] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpenCreate(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Save Link
            </button>
          </div>
        </form>
      </Modal>

      {/* Embedded Preview Modal */}
      {previewDoc && previewEmbed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0b162c] shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-5 py-3">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-white">{previewDoc.title}</h2>
                <p className="text-[11px] text-slate-400 capitalize">
                  {previewDoc.type === "sheet"
                    ? "Google Sheet"
                    : previewDoc.type === "doc"
                      ? "Google Doc"
                      : "Google Drive"}{" "}
                  · {previewDoc.category}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {isCEO && previewDoc.type !== "other" && (
                  <div className="inline-flex rounded-lg border border-slate-700 bg-[#060d1a] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setPreviewMode("view")}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                        effectiveMode === "view"
                          ? "bg-cyan-500/20 text-cyan-200"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <Eye className="h-3 w-3" /> View
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode("edit")}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                        effectiveMode === "edit"
                          ? "bg-amber-500/20 text-amber-200"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                  </div>
                )}
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20"
                >
                  Open <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800"
                  aria-label="Close preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <iframe
              key={previewEmbed}
              src={previewEmbed}
              title={previewDoc.title}
              className="w-full flex-1 border-0 bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default function DocumentsPage() {
  return (
    <PortalShell requiredPermission="view_documents">
      <DocumentsContent />
    </PortalShell>
  );
}
