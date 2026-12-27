import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Bell, Check, ChevronLeft, ChevronRight, Eye, FileText, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { staffApi } from "../../services/api";

const emptyForm = () => ({ title: "", description: "", priority: "normal", recipientType: "supervisor", supervisorId: "", clientRequestId: crypto.randomUUID() });
const formatTime = (value) => value ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";
const formatReadTime = (value) => value ? `${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(value))} IST` : "Not opened yet";
const priorityStyle = { normal: "bg-slate-100 text-slate-700", high: "bg-amber-100 text-amber-800", urgent: "bg-rose-100 text-rose-700" };
const label = (value) => String(value || "").replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

function Modal({ title, children, onClose, footer, width = "max-w-2xl" }) {
  useEffect(() => {
    const onKey = (event) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[700] grid place-items-center overflow-y-auto bg-slate-950/60 p-3 sm:p-5" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`my-auto flex max-h-[92vh] w-full ${width} flex-col overflow-hidden rounded-2xl bg-white shadow-2xl`}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <h3 className="text-lg font-extrabold text-slate-950">{title}</h3>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={19} /></button>
        </div>
        <div className="overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-5 py-4 sm:px-6">{footer}</div>}
      </div>
    </div>
  );
}
function PriorityBadge({ value }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-extrabold ${priorityStyle[value] || priorityStyle.normal}`}>{label(value)}</span>;
}

function ReadStatus({ note }) {
  if (note.recipientType === "all_supervisors" && !note.received) return <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">{note.readCount} of {note.recipientCount} Read</span>;
  const read = note.sent ? note.readCount === note.recipientCount : note.read;
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${read ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{read ? "Read" : "Unread"}</span>;
}

export default function NoteManagement({ staffUser, scope, onNotificationsChanged }) {
  const location = useLocation();
  const navigate = useNavigate();
  const listRef = useRef(null);
  const [tab, setTab] = useState("all");
  const [filters, setFilters] = useState({ search: "", supervisorId: "", priority: "", readStatus: "", from: "", to: "", order: "desc" });
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [summary, setSummary] = useState({ total: 0, received: 0, sent: 0, unread: 0 });
  const [supervisors, setSupervisors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [routeError, setRouteError] = useState("");
  const [success, setSuccess] = useState("");
  const [detail, setDetail] = useState(null);
  const [linkedNote, setLinkedNote] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [deleting, setDeleting] = useState(null);
  const noteId = new URLSearchParams(location.search).get("noteId");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [listResult, summaryResult] = await Promise.all([
        staffApi.notes({ tab, page, limit: 20, search: debouncedSearch, ...Object.fromEntries(Object.entries(filters).filter(([key]) => key !== "search")) }),
        staffApi.noteSummary(),
      ]);
      setRows(listResult.data || []);
      setPagination(listResult.pagination || { page: 1, pages: 1, total: 0 });
      setSummary(summaryResult.data || { total: 0, received: 0, sent: 0, unread: 0 });
      setError("");
    } catch (issue) {
      setError(issue.message || "Unable to load notes");
    } finally {
      setLoading(false);
    }
  }, [tab, page, debouncedSearch, filters]);

  useEffect(() => { const timer = window.setTimeout(() => setDebouncedSearch(filters.search), 250); return () => window.clearTimeout(timer); }, [filters.search]);
  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer); }, [load, reloadNonce]);
  useEffect(() => {
    if (staffUser.role !== "admin") return;
    staffApi.noteRecipients().then((response) => setSupervisors(response.data || [])).catch((issue) => setError(issue.message));
  }, [staffUser.role]);

  const openNote = useCallback(async (id, fromNotification = false) => {
    setBusy(true);
    setError("");
    setRouteError("");
    try {
      const response = await staffApi.note(id);
      let note = response.data;
      if (note.received) {
        const readResult = await staffApi.setNoteRead(id);
        note = readResult.data;
        await onNotificationsChanged?.();
      }
      setDetail(note);
      if (fromNotification) setLinkedNote(note);
      setReloadNonce((value) => value + 1);
    } catch (issue) {
      setDetail(null);
      setLinkedNote(null);
      const message = issue.status === 404 ? "This note is no longer available." : issue.message || "Unable to open note";
      if (fromNotification) setRouteError(message);
      else setError(message);
      if (fromNotification) await onNotificationsChanged?.();
    } finally {
      setBusy(false);
    }
  }, [onNotificationsChanged, setDetail]);

  useEffect(() => {
    if (!noteId) return;
    const timer = window.setTimeout(() => {
      setTab("received");
      setPage(1);
      setFilters({ search: "", supervisorId: "", priority: "", readStatus: "", from: "", to: "", order: "desc" });
      openNote(noteId, true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [noteId, openNote]);

  // Refresh receipts without marking another recipient's note as read.
  const detailId = detail?._id;
  useEffect(() => {
    if (!detailId) return;
    let cancelled = false;
    const refresh = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const response = await staffApi.note(detailId);
        if (cancelled) return;
        setDetail(response.data);
        setRows((current) => current.map((note) => note._id === detailId ? response.data : note));
      } catch { /* Keep the last confirmed receipt until the next refresh. */ }
    };
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => { cancelled = true; window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [detailId]);

  const selectSummary = (key) => {
    setTab(key);
    setPage(1);
    setLinkedNote(null);
    setDebouncedSearch("");
    setFilters({ search: "", supervisorId: "", priority: "", readStatus: "", from: "", to: "", order: "desc" });
    setReloadNonce((value) => value + 1);
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const closeDetail = () => {
    setDetail(null);
    if (noteId) navigate(`/${scope}/note-management`, { replace: true });
  };

  const changeFilter = (key, value) => { setFilters((current) => ({ ...current, [key]: value })); setPage(1); };
  const resetFilters = () => { setFilters({ search: "", supervisorId: "", priority: "", readStatus: "", from: "", to: "", order: "desc" }); setPage(1); };
  const startCreate = () => { setEditing(null); setForm({ ...emptyForm(), recipientType: staffUser.role === "admin" ? "supervisor" : "admin" }); setFormOpen(true); setError(""); };
  const startEdit = (note) => { setEditing(note); setForm({ title: note.title, description: note.description, priority: note.priority, recipientType: note.recipientType, supervisorId: "" }); setFormOpen(true); setDetail(null); };
  const recipientReady = Boolean(editing) || staffUser.role === "supervisor" || (form.recipientType === "all_supervisors" ? supervisors.length > 0 : Boolean(form.supervisorId));

  const saveNote = async (event) => {
    event.preventDefault();
    if (busy || !recipientReady || !form.title.trim() || !form.description.trim()) return;
    setBusy(true);
    setError("");
    try {
      if (editing) {
        const response = await staffApi.updateNote(editing._id, { title: form.title.trim(), description: form.description.trim(), priority: form.priority });
        setSuccess(response.changed ? "Note updated and recipients notified." : "No changes to save.");
      } else {
        await staffApi.createNote({ title: form.title.trim(), description: form.description.trim(), priority: form.priority, recipientType: form.recipientType, ...(form.recipientType === "supervisor" ? { supervisorId: form.supervisorId } : {}), clientRequestId: form.clientRequestId });
        setSuccess("Note sent successfully.");
      }
      setFormOpen(false);
      setEditing(null);
      await load();
      await onNotificationsChanged?.();
    } catch (issue) {
      setError(issue.message || "Unable to save note");
    } finally { setBusy(false); }
  };

  const removeNote = async () => {
    if (!deleting || busy) return;
    setBusy(true);
    try {
      await staffApi.deleteNote(deleting._id);
      setDeleting(null);
      setDetail(null);
      setLinkedNote(null);
      setSuccess("Note deleted.");
      await load();
      await onNotificationsChanged?.();
    } catch (issue) { setError(issue.message || "Unable to delete note"); }
    finally { setBusy(false); }
  };

  const displayedRows = useMemo(() => linkedNote && tab === "received" && !rows.some((item) => item._id === linkedNote._id) ? [linkedNote, ...rows] : rows, [linkedNote, rows, tab]);

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl lg:text-3xl">Note Management</h2><p className="mt-1 text-sm text-slate-500">Manage internal notes and communication.</p></div>
        <button type="button" onClick={startCreate} className="wf-btn wf-btn-primary"><Plus size={17} /> Create Note</button>
      </div>
      {error && <div role="alert" className="mb-4 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div>}
      {routeError && <div role="alert" className="mb-4 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{routeError}</div>}
      {success && <div role="status" className="mb-4 flex items-center justify-between rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">{success}<button type="button" onClick={() => setSuccess("")} aria-label="Dismiss message"><X size={16} /></button></div>}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["all", "Total Notes", summary.total, FileText], ["received", "Received Notes", summary.received, Bell], ["sent", "Sent Notes", summary.sent, Check], ["unread", "Unread Notes", summary.unread, Eye]].map(([key, name, value, Icon]) => <button key={key} type="button" onClick={() => selectSummary(key)} aria-pressed={tab === key} aria-controls="note-results" className={`rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:border-blue-300 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 sm:p-5 ${tab === key ? "border-blue-400 ring-1 ring-blue-100" : "border-slate-100"}`}><div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600"><Icon size={19} /></div><p className="text-xs font-semibold text-slate-500 sm:text-sm">{name}</p><p className="mt-1 text-2xl font-extrabold text-slate-950">{value}</p></button>)}
      </div>
      <p className="mb-2 text-xs text-slate-500">Tap or click a note row to open it.</p>
      <div id="note-results" ref={listRef} className="scroll-mt-24 rounded-2xl border border-slate-100 bg-white shadow-sm">
        <div className="flex flex-wrap gap-1 border-b border-slate-100 p-3 sm:p-4">{[["all", "All Notes"], ["received", "Received Notes"], ["sent", "Sent Notes"], ["unread", "Unread Notes"]].map(([key, name]) => <button key={key} type="button" onClick={() => { setTab(key); setPage(1); }} className={`rounded-xl px-3 py-2 text-xs font-extrabold sm:text-sm ${tab === key ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{name}</button>)}</div>
        <div className="grid gap-3 border-b border-slate-100 p-3 sm:grid-cols-2 sm:p-4 xl:grid-cols-4">
          <label className="relative sm:col-span-2"><Search size={17} className="absolute left-3 top-3 text-slate-400" /><input className="wf-input w-full pl-10" aria-label="Search notes" value={filters.search} onChange={(event) => changeFilter("search", event.target.value)} placeholder="Search ID, title, description or name" /></label>
          {staffUser.role === "admin" && <select aria-label="Filter by Supervisor" className="wf-input" value={filters.supervisorId} onChange={(event) => changeFilter("supervisorId", event.target.value)}><option value="">All Supervisors</option>{supervisors.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select>}
          <select aria-label="Filter by priority" className="wf-input" value={filters.priority} onChange={(event) => changeFilter("priority", event.target.value)}><option value="">All Priorities</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select>
          <select aria-label="Filter by read status" className="wf-input" value={filters.readStatus} onChange={(event) => changeFilter("readStatus", event.target.value)}><option value="">All Read Statuses</option><option value="read">Read</option><option value="unread">Unread</option></select>
          <label className="text-xs font-bold text-slate-500">From<input aria-label="From date" type="date" className="wf-input mt-1 w-full" value={filters.from} onChange={(event) => changeFilter("from", event.target.value)} /></label>
          <label className="text-xs font-bold text-slate-500">To<input aria-label="To date" type="date" className="wf-input mt-1 w-full" value={filters.to} onChange={(event) => changeFilter("to", event.target.value)} /></label>
          <select aria-label="Sort notes" className="wf-input" value={filters.order} onChange={(event) => changeFilter("order", event.target.value)}><option value="desc">Latest first</option><option value="asc">Oldest first</option></select>
          <button type="button" onClick={resetFilters} className="wf-btn wf-btn-secondary">Reset Filters</button>
        </div>
        {loading ? <div className="p-10 text-center text-sm font-bold text-slate-500">Loading notes...</div> : displayedRows.length ? <div className="overflow-x-auto"><table className="min-w-[1050px] w-full text-left text-sm"><thead className="bg-slate-50 text-xs font-extrabold uppercase tracking-wide text-slate-500"><tr>{["Note ID", "Note Title", "From", "To", "Priority", "Read Status", "Created Date", "Last Updated", "Actions"].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{displayedRows.map((note) => <tr key={note._id} tabIndex={0} aria-label={`Open note: ${note.title}`} onClick={(event) => { if (!event.target.closest("button, a, input, select, textarea")) openNote(note._id); }} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); openNote(note._id); } }} className={`cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:-outline-offset-2 ${linkedNote?._id === note._id ? "bg-blue-50" : "hover:bg-blue-50 active:bg-blue-100"}`} ><td className="px-4 py-3 text-xs font-bold text-blue-700">{note.noteCode}</td><td className="max-w-[220px] truncate px-4 py-3 font-bold text-slate-900" title={note.title}>{note.title}</td><td className="px-4 py-3 text-slate-600">{note.senderName}</td><td className="px-4 py-3 text-slate-600">{note.recipientType === "all_supervisors" ? `All Supervisors (${note.recipientCount})` : note.recipients.map((item) => item.name).join(", ")}</td><td className="px-4 py-3"><PriorityBadge value={note.priority} /></td><td className="px-4 py-3"><button type="button" onClick={() => openNote(note._id)} aria-label={`View read receipts for ${note.noteCode}`} className="rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"><ReadStatus note={note} />{(note.sent || staffUser.role === "admin") && <span className="mt-2 block text-xs text-slate-500">{note.recipients.length === 1 ? (note.recipients[0].readAt ? `Opened ${formatReadTime(note.recipients[0].readAt)}` : "Not opened yet") : "View who opened →"}</span>}</button></td><td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600">{formatTime(note.createdAt)}</td><td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600">{formatTime(note.updatedAt)}</td><td className="px-4 py-3"><div className="flex items-center gap-1"><button type="button" title="View Note" aria-label={`View ${note.noteCode}`} onClick={() => openNote(note._id)} className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"><Eye size={17} /></button>{note.owned && <><button type="button" title="Edit Note" aria-label={`Edit ${note.noteCode}`} onClick={() => startEdit(note)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"><Pencil size={17} /></button><button type="button" title="Delete Note" aria-label={`Delete ${note.noteCode}`} onClick={() => setDeleting(note)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 size={17} /></button></>}</div></td></tr>)}</tbody></table></div> : <div className="p-10 text-center"><FileText className="mx-auto mb-3 text-slate-300" size={30} /><p className="font-bold text-slate-700">No notes found</p><p className="mt-1 text-sm text-slate-500">Try changing the filters or create a note.</p></div>}
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs font-semibold text-slate-500"><span>{pagination.total} notes · Page {pagination.page} of {pagination.pages}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-lg border p-2 disabled:opacity-40" aria-label="Previous page"><ChevronLeft size={17} /></button><button type="button" disabled={page >= pagination.pages} onClick={() => setPage((value) => value + 1)} className="rounded-lg border p-2 disabled:opacity-40" aria-label="Next page"><ChevronRight size={17} /></button></div></div>
      </div>

      {formOpen && <Modal title={editing ? "Edit Note" : "Create Note"} onClose={() => { if (!busy) setFormOpen(false); }} footer={<><button type="button" onClick={() => setFormOpen(false)} disabled={busy} className="wf-btn wf-btn-secondary">Cancel</button><button type="submit" form="note-form" disabled={busy || !recipientReady} className="wf-btn wf-btn-primary">{busy ? "Saving..." : editing ? "Save Changes" : "Send Note"}</button></>}>{error && <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">{error}</p>}<form id="note-form" onSubmit={saveNote} className="space-y-4"><label className="block text-sm font-bold text-slate-700">Note Title<input required maxLength={160} className="wf-input mt-1 w-full" value={form.title} onChange={(event) => setForm((value) => ({ ...value, title: event.target.value }))} /></label>{!editing && staffUser.role === "admin" && <><label className="block text-sm font-bold text-slate-700">Send To<select className="wf-input mt-1 w-full" value={form.recipientType} onChange={(event) => setForm((value) => ({ ...value, recipientType: event.target.value, supervisorId: "" }))}><option value="supervisor">Particular Supervisor</option><option value="all_supervisors">All Supervisors</option></select></label>{form.recipientType === "supervisor" ? <label className="block text-sm font-bold text-slate-700">Select Supervisor<select required className="wf-input mt-1 w-full" value={form.supervisorId} onChange={(event) => setForm((value) => ({ ...value, supervisorId: event.target.value }))}><option value="">Select an active Supervisor</option>{supervisors.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label> : <p className="rounded-xl bg-blue-50 p-3 text-sm font-bold text-blue-700">This note will reach {supervisors.length} active Supervisor{supervisors.length === 1 ? "" : "s"}.</p>}{supervisors.length === 0 && <p className="text-sm font-bold text-rose-600">No active Supervisors are available.</p>}</>}{!editing && staffUser.role === "supervisor" && <label className="block text-sm font-bold text-slate-700">Send To<input readOnly value="Admin" className="wf-input mt-1 w-full bg-slate-50" /></label>}{editing && <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-700">Recipients stay the same. Saving changes will mark their copies unread and send a new notification.</p>}<label className="block text-sm font-bold text-slate-700">Priority<select className="wf-input mt-1 w-full" value={form.priority} onChange={(event) => setForm((value) => ({ ...value, priority: event.target.value }))}><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label><label className="block text-sm font-bold text-slate-700">Note Description<textarea required maxLength={10000} rows={7} className="wf-input mt-1 w-full resize-y" value={form.description} onChange={(event) => setForm((value) => ({ ...value, description: event.target.value }))} /></label></form></Modal>}

      {detail && (
        <Modal
          title={detail.title}
          onClose={closeDetail}
          width="max-w-xl"
          footer={
            <>
              {detail.owned && <>
                <button type="button" onClick={() => startEdit(detail)} className="wf-btn wf-btn-secondary">Edit Note</button>
                <button type="button" onClick={() => { setDeleting(detail); setDetail(null); }} className="wf-btn wf-btn-secondary text-rose-600">Delete Note</button>
              </>}
              <button type="button" onClick={closeDetail} className="wf-btn wf-btn-primary">Close</button>
            </>
          }
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-semibold text-slate-600">{detail.noteCode}</span>
              <PriorityBadge value={detail.priority} />
              <ReadStatus note={detail} />
            </div>
            <div className="rounded-xl border-l-4 border-blue-500 bg-slate-50 px-4 py-4">
              <p className="whitespace-pre-wrap text-base font-medium leading-7 text-slate-800">{detail.description}</p>
            </div>
            <div className="grid gap-4 text-sm sm:grid-cols-2">
              <div><p className="text-xs font-bold uppercase tracking-wide text-slate-500">From</p><p className="mt-1 font-semibold text-slate-800">{detail.senderName} <span className="font-normal text-slate-500">({label(detail.senderRole)})</span></p></div>
              <div><p className="text-xs font-bold uppercase tracking-wide text-slate-500">To</p><p className="mt-1 font-semibold text-slate-800">{detail.recipientType === "all_supervisors" ? `All Supervisors (${detail.recipientCount})` : detail.recipients.map((item) => item.name).join(", ")}</p></div>
            </div>
            {detail.received && detail.read && <p className="flex items-center gap-2 text-xs font-semibold text-emerald-700"><Check size={15} /> Read {formatTime(detail.recipients.find((item) => String(item.staffId) === String(staffUser.id))?.readAt)}</p>}
            {(staffUser.role === "admin" || detail.sent) && (
              <div className="rounded-xl border border-slate-100">
                <div className="flex items-center justify-between gap-3 px-4 py-3"><h4 className="text-sm font-bold text-slate-800">Recipient read receipts</h4><span className="text-xs font-semibold text-slate-500">{detail.readCount} of {detail.recipientCount} seen</span></div>
                <p className="px-4 pb-3 text-xs text-slate-500">First opened time for the current version · IST. Updates automatically every 15 seconds.</p>
                <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto border-t border-slate-100">
                  {detail.recipients.map((item) => <div key={item.staffId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"><span className="font-semibold text-slate-700">{item.name}</span><div className="text-right"><span className={item.readAt ? "font-bold text-emerald-700" : "font-bold text-amber-700"}>{item.readAt ? "Seen" : "Not opened yet"}</span>{item.readAt && <time dateTime={item.readAt} className="mt-1 block text-slate-500">{formatReadTime(item.readAt)}</time>}</div></div>)}
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-100 pt-4 text-xs text-slate-500"><span>Created {formatTime(detail.createdAt)}</span><span>Updated {formatTime(detail.updatedAt)}</span></div>
          </div>
        </Modal>
      )}

      {deleting && <Modal title="Delete Note?" onClose={() => { if (!busy) setDeleting(null); }} width="max-w-md" footer={<><button type="button" disabled={busy} onClick={() => setDeleting(null)} className="wf-btn wf-btn-secondary">Cancel</button><button type="button" disabled={busy} onClick={removeNote} className="wf-btn wf-btn-primary bg-rose-600">{busy ? "Deleting..." : "Delete Note"}</button></>}><p className="text-sm leading-6 text-slate-600">Delete <strong>{deleting.title}</strong> and its related notifications? This cannot be undone.</p></Modal>}
    </div>
  );
}
