"use client";

import { useEffect, useRef, useState } from "react";
import { signOut } from "@/app/sign-in/actions";
import { ArrowUpRightIcon, CheckIcon, DatabaseIcon, FilterIcon, LightBulbIcon, ListSelectIcon, NavArrowLeftIcon, NavArrowRightIcon, PlusIcon, ShopIcon, UploadIcon, ViewGridIcon, XmarkIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { SearchInput } from "@/components/ui/search-input";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarItem } from "@/components/ui/sidebar";
import { StatCard } from "@/components/ui/stat-card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { displayDate, isLeadStatus, LEAD_SETS, PAGE_SIZES, websiteLink, type LeadDetail, type LeadList, type LeadSet, type LeadStatus, type Scope, type Suggestion } from "@/lib/leads";
import { ImportDialog } from "./import-dialog";
import { LeadForm } from "./lead-form";
import { LeadPanel } from "./lead-panel";
import { MoveLeads } from "./move-leads";
import { PanelDivider } from "./panel-divider";
import { SuggestionLibrary } from "./suggestion-library";
import { AvatarMark, crmRequest, LevelBadge, message, mutate, numberText, StatusBadge, StatusOptions } from "./shared";

const views = [
  { key: "all", title: "Lead database", nav: "Lead database", caption: "All leads", icon: DatabaseIcon },
  { key: "raw", title: "Raw leads", nav: "Raw leads", description: "Review prospects and choose who joins your working set.", caption: "Raw leads", icon: ViewGridIcon },
  { key: "working", title: "Working set", nav: "Working set", description: "Focus on the leads you’re actively working through.", caption: "Working set", icon: ListSelectIcon },
  { key: "completed", title: "Completed", nav: "Completed", description: "Review successful leads you’ve finished working on.", caption: "Completed", icon: CheckIcon },
  { key: "unqualified", title: "Unqualified", nav: "Unqualified", description: "Review leads you decided to stop pursuing.", caption: "Unqualified", icon: XmarkIcon },
] as const;

const setNames: Record<LeadSet, string> = { raw: "raw leads", working: "the working set", completed: "Completed", unqualified: "Unqualified" };
const rowSets: Record<LeadSet, string> = { ...LEAD_SETS, raw: "Raw", working: "Working" };

export default function Workspace({ initialList, initialLead, initialSuggestions, demo, buildTime }: {
  initialList: LeadList; initialLead: LeadDetail | null; initialSuggestions: Suggestion[]; demo: boolean; buildTime?: string;
}) {
  const [list, setList] = useState(initialList);
  const [scope, setScope] = useState<Scope>("all");
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const [status, setStatus] = useState<LeadStatus | "">("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState(() => new Set<number>());
  const [lead, setLead] = useState(initialLead);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [moving, setMoving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState<"add" | "import" | "library" | null>(null);
  const [suggestions, setSuggestions] = useState(initialSuggestions);
  const [buildLabel, setBuildLabel] = useState("");
  const lastChecked = useRef<number | null>(null);
  const detailRequest = useRef<AbortController | null>(null);
  const listRequestStarted = useRef(false);
  const view = views.find(view => view.key === scope)!;
  const split = !mobile && (Boolean(lead) || detailLoading);
  const hasFilters = Boolean(query.trim() || level || status);
  const visibleIds = list.items.map(row => row.id);
  const allVisible = visibleIds.length > 0 && visibleIds.every(id => selected.has(id));
  const someVisible = visibleIds.some(id => selected.has(id));

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1049px)");
    const update = () => setMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (buildTime) setBuildLabel(new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(buildTime)));
  }, [buildTime]);

  useEffect(() => {
    if (!listRequestStarted.current && scope === "all" && !query && !level && !status && page === 1 && size === 10 && !revision) return;
    listRequestStarted.current = true;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      const params = new URLSearchParams({ scope, q: query, level, status, page: String(page), size: String(size) });
      try {
        const next = await crmRequest<LeadList>("?" + params, { signal: controller.signal });
        if (!controller.signal.aborted) setList(next);
      } catch (error) {
        if (!controller.signal.aborted) setError(message(error));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, query ? 180 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [scope, query, level, status, page, size, revision]);

  async function openLead(id: number) {
    detailRequest.current?.abort();
    const controller = new AbortController();
    detailRequest.current = controller;
    setError("");
    setMobileOpen(true);
    setDetailLoading(true);
    try {
      const next = await crmRequest<LeadDetail>("?lead=" + id, { signal: controller.signal });
      if (!controller.signal.aborted) setLead(next);
    } catch (error) {
      if (!controller.signal.aborted) {
        setError(message(error));
        setMobileOpen(false);
      }
    } finally {
      if (!controller.signal.aborted) setDetailLoading(false);
    }
  }

  function closeLead() {
    detailRequest.current?.abort();
    setMobileOpen(false);
    setDetailLoading(false);
    if (!mobile) setLead(null);
  }

  function clearSelection() {
    setSelected(new Set());
    lastChecked.current = null;
  }

  function clearFilters() {
    setQuery("");
    setLevel("");
    setStatus("");
    setPage(1);
    clearSelection();
  }

  function changeScope(next: Scope) {
    if (scope === next) return;
    setScope(next);
    clearFilters();
    setError("");
    closeLead();
  }

  function toggle(ids: number[], checked: boolean) {
    setSelected(previous => {
      const next = new Set(previous);
      for (const id of ids) if (checked) next.add(id); else next.delete(id);
      return next;
    });
  }

  function toggleRow(id: number, checked: boolean, range: boolean) {
    const start = visibleIds.indexOf(lastChecked.current ?? -1);
    const end = visibleIds.indexOf(id);
    toggle(range && start >= 0 ? visibleIds.slice(Math.min(start, end), Math.max(start, end) + 1) : [id], checked);
    lastChecked.current = id;
  }

  function refresh() {
    setRevision(value => value + 1);
  }

  async function move(ids: number[], leadSet: LeadSet) {
    setMoving(true);
    setError("");
    try {
      const { count } = await mutate<{ count: number }>({ action: "move", ids, leadSet });
      setLead(previous => previous && ids.includes(previous.id) ? { ...previous, leadSet, working: leadSet === "working" } : previous);
      clearSelection();
      refresh();
      setNotice(count ? `${numberText(count)} ${count === 1 ? "lead" : "leads"} moved to ${setNames[leadSet]}.` : "The selected leads are already in that set.");
    } catch (error) {
      setError(message(error));
    } finally {
      setMoving(false);
    }
  }

  function imported(count: number) {
    setDialog(null);
    changeScope("raw");
    clearFilters();
    setNotice(`${numberText(count)} ${count === 1 ? "lead" : "leads"} imported into raw leads.`);
    refresh();
  }

  function added(next: LeadDetail) {
    setDialog(null);
    if (scope !== "all") changeScope(next.leadSet);
    detailRequest.current?.abort();
    setDetailLoading(false);
    setLead(next);
    setMobileOpen(true);
    clearFilters();
    setError("");
    setNotice(`Lead added to ${setNames[next.leadSet]}.`);
    refresh();
  }

  const panel = lead && <LeadPanel key={lead.id} lead={lead} suggestions={suggestions} demo={demo} busy={moving} close={closeLead}
    move={destination => move([lead.id], destination)} copyStatus={setNotice}
    update={next => {
      setLead(current => current?.id === next.id ? next : current);
      if (status && next.status !== status) toggle([next.id], false);
      refresh();
    }} />;
  const totalPages = Math.max(1, Math.ceil(list.total / size));
  const currentPage = list.page;

  return <div className="workspace">
    <Sidebar className="workspace-sidebar" data-spacing-role="sidebar">
      <SidebarHeader className="brand">
        <span className="brand-mark"><ShopIcon aria-hidden="true" /></span>
        <span>Fieldwork</span>
      </SidebarHeader>
      <SidebarContent className="workspace-navigation">
        <nav aria-label="Workspace">
          <SidebarGroupLabel className="workspace-label">Workspace</SidebarGroupLabel>
          <SidebarGroup>
            {views.map(item => <SidebarItem key={item.key} label={item.nav} active={item.key === scope} aria-current={item.key === scope ? "page" : undefined}
              icon={<item.icon aria-hidden="true" />} onClick={() => changeScope(item.key)} />)}
          </SidebarGroup>
        </nav>
      </SidebarContent>
      <SidebarFooter className="sidebar-bottom">
        <SidebarItem label="Suggestions" icon={<LightBulbIcon aria-hidden="true" />} onClick={() => setDialog("library")} />
      </SidebarFooter>
    </Sidebar>
    <div className="workspace-main">
      <div className="workspace-top">
      <header className="topbar">
        <div className="mobile-brand"><span className="brand-mark"><ShopIcon aria-hidden="true" /></span> Fieldwork</div>
        <div className="breadcrumb"><span>Shopify outreach</span><NavArrowRightIcon aria-hidden="true" /><strong>{view.title}</strong></div>
        {demo && <span className="demo-label">Sample workspace</span>}
        <Button className="mobile-library" variant="ghost" size="icon" aria-label="Suggestions" title="Suggestions" onClick={() => setDialog("library")}><LightBulbIcon aria-hidden="true" /></Button>
        <form action={signOut} className="auth-session"><Button type="submit" variant="ghost" size="sm">Sign out</Button></form>
      </header>
      <nav className="mobile-nav" aria-label="Workspace">
        {views.map(item => <SidebarItem key={item.key} label={item.nav} active={item.key === scope} aria-current={item.key === scope ? "page" : undefined}
          icon={<item.icon aria-hidden="true" />} onClick={() => changeScope(item.key)} />)}
      </nav>
      </div>
      <main className="main-content" id="main-content">
        <div className="page-header" data-manual={!demo}>
          {view.key === "all" ? <div><h1>Lead database</h1><p>Review Shopify prospects and build your working set.</p></div>
            : <div><h1>{view.title}</h1><p>{view.description}</p></div>}
          <div className="page-actions">
            {!demo && <Button variant="outline" onClick={() => setDialog("add")}><PlusIcon aria-hidden="true" /> Add lead</Button>}
            <Button onClick={() => setDialog("import")}><UploadIcon aria-hidden="true" /> Import CSV</Button>
          </div>
        </div>
        <section className="metrics" aria-label="Lead counts">
          <StatCard className="primary-metric" label={scope === "all" ? "Total leads" : view.caption} value={numberText(list.counts[scope])} icon={<view.icon aria-hidden="true" />} />
          {views.filter(item => item.key !== scope).map(item => <div className="secondary-metric" key={item.key}>
            <span className="metric-icon"><item.icon aria-hidden="true" /></span>
            <div><strong>{numberText(list.counts[item.key])}</strong><span>{item.caption}</span></div>
          </div>)}
        </section>
        {error && <div className="inline-error workspace-error" role="alert">{error} <Button size="sm" variant="ghost" onClick={() => { setError(""); refresh(); }}>Dismiss</Button></div>}
        <div className="work-area" data-split={split}>
          <Card className="records" id="lead-list" aria-label={view.caption}>
            <div className="table-title"><h2 id="lead-list-title">{view.caption}</h2><span>{numberText(list.total)} {list.total === 1 ? "record" : "records"}</span></div>
            <div className="table-toolbar">
              <div className="search-field"><SearchInput type="search" aria-label="Search leads" placeholder="Search leads…" maxLength={500} value={query}
                onChange={event => { setQuery(event.target.value); setPage(1); clearSelection(); }} /></div>
              <div className="filter-controls" role="group" aria-label="Lead filters">
                <div className="filter-field"><FilterIcon aria-hidden="true" /><NativeSelect aria-label="Filter by status" value={status}
                  onChange={event => {
                    const next = event.target.value;
                    if (next === "" || isLeadStatus(next)) {
                      setStatus(next);
                      setPage(1);
                      clearSelection();
                    }
                  }}>
                  <option value="">All statuses</option>
                  <StatusOptions />
                </NativeSelect></div>
                <div className="filter-field"><FilterIcon aria-hidden="true" /><NativeSelect aria-label="Filter by level" value={level}
                  onChange={event => { setLevel(event.target.value); setPage(1); clearSelection(); }}>
                  <option value="">All levels</option>
                  {list.levels.map(value => <option key={value} value={value}>{value}</option>)}
                </NativeSelect></div>
              </div>
              {hasFilters && <Button className="clear-filters" size="sm" variant="ghost" onClick={clearFilters}>Clear filters</Button>}
            </div>
            {selected.size > 0 && <div className="bulk-bar" aria-label="Bulk actions">
              <strong>{numberText(selected.size)} selected</strong>
              <MoveLeads key={scope} from={scope === "all" ? undefined : scope} busy={moving} disabled={demo}
                move={destination => move([...selected], destination)} />
              <Button size="sm" variant="ghost" onClick={clearSelection}>Clear</Button>
            </div>}
            {list.items.length ? <Table className="lead-table" aria-label={view.caption} aria-busy={loading}
              scrollLabel={split ? "Scrollable leads table" : undefined}>
              <TableHeader><TableRow>
                <TableHead scope="col" className="select-cell"><Checkbox aria-label="Select all leads on this page" disabled={loading} checked={allVisible} indeterminate={!allVisible && someVisible} onCheckedChange={checked => toggle(visibleIds, checked)} /></TableHead>
                <TableHead scope="col">Store</TableHead><TableHead scope="col" className="website-col">Website</TableHead><TableHead scope="col" className="level-col">Level</TableHead>
                <TableHead scope="col" className="status-col">Status</TableHead>
                <TableHead scope="col" className="set-col">Set</TableHead><TableHead scope="col" className="date-col">Updated</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {list.items.map(row => {
                  const active = mobile ? mobileOpen && lead?.id === row.id : lead?.id === row.id;
                  const url = websiteLink(row.website);
                  return <TableRow key={row.id} data-state={selected.has(row.id) || active ? "selected" : undefined} data-open={active}>
                    <TableCell className="select-cell"><Checkbox checked={selected.has(row.id)} disabled={loading}
                      aria-label={`Select ${row.name}`} onCheckedChange={(checked, info) => toggleRow(row.id, checked, "shiftKey" in info.event && Boolean(info.event.shiftKey))} /></TableCell>
                    <TableCell><Button variant="ghost" className="open-record" aria-expanded={active} onClick={() => void openLead(row.id)}>
                      <AvatarMark name={row.name} /><span className="record-name" title={row.name}>{row.name}</span>
                    </Button></TableCell>
                    <TableCell className="website-col">
                      {url ? <a className="website-cell" href={url} title={row.website} target="_blank" rel="noreferrer"><span>{row.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}</span><ArrowUpRightIcon aria-hidden="true" /></a> : <span className="muted-text">{row.website || "—"}</span>}
                    </TableCell>
                    <TableCell className="level-col"><LevelBadge level={row.level} /></TableCell>
                    <TableCell className="status-col"><StatusBadge status={row.status} /></TableCell>
                    <TableCell className="set-col"><span className="set-label" data-lead-set={row.leadSet}><i aria-hidden="true" />{rowSets[row.leadSet]}</span></TableCell>
                    <TableCell className="date-col"><time dateTime={row.updatedAt}>{displayDate(row.updatedAt)}</time></TableCell>
                  </TableRow>;
                })}
              </TableBody>
            </Table> : <div className="empty-records" aria-busy={loading}>
              <span className="empty-icon"><view.icon aria-hidden="true" /></span>
              <h3>{loading ? "Loading leads…" : hasFilters ? "No matching leads" : "No leads yet"}</h3>
              <p>{hasFilters ? "Change the filters or search terms to see more leads." : scope === "all" || scope === "raw" ? "Add a lead manually or import a CSV." : "Add a lead here or move one from the lead database."}</p>
              {list.counts.all > 0 && scope !== "all" && scope !== "raw" && !hasFilters && <Button variant="outline" onClick={() => changeScope("all")}>Go to lead database</Button>}
            </div>}
            <div className="table-footer">
              <span>{list.total ? `${numberText((currentPage - 1) * size + 1)}–${numberText((currentPage - 1) * size + list.items.length)} of ${numberText(list.total)}` : "0 records"}</span>
              <div className="table-paging"><label htmlFor="page-size">Rows per page</label><NativeSelect id="page-size" aria-label="Rows per page" value={size}
                onChange={event => { setSize(Number(event.target.value)); setPage(1); lastChecked.current = null; }}>
                {PAGE_SIZES.map(n => <option key={n} value={n}>{n}</option>)}
              </NativeSelect>
                <Button variant="outline" size="icon" aria-label="Previous page" title="Previous page" disabled={currentPage <= 1 || loading} onClick={() => { setPage(currentPage - 1); lastChecked.current = null; }}><NavArrowLeftIcon aria-hidden="true" /></Button>
                <Button variant="outline" size="icon" aria-label="Next page" title="Next page" disabled={currentPage >= totalPages || loading} onClick={() => { setPage(currentPage + 1); lastChecked.current = null; }}><NavArrowRightIcon aria-hidden="true" /></Button>
              </div>
            </div>
          </Card>
          {split && <>
            <PanelDivider />
            <section className="detail-desktop" aria-label="Lead record" aria-busy={detailLoading}>{detailLoading ? <Card className="detail-loading" role="status">Loading lead…</Card> : panel}</section>
          </>}
        </div>
        {buildLabel && <footer className="build-info">Built <time dateTime={buildTime} title={buildTime}>{buildLabel}</time></footer>}
      </main>
    </div>
    {mobile && <Dialog open={mobileOpen} onOpenChange={open => { if (!open) closeLead(); }}>
      <DialogContent className="mobile-record-dialog">
        <DialogTitle className="sr-only">Lead record</DialogTitle>
        {detailLoading ? <p role="status" className="detail-loading">Loading lead…</p> : panel}
      </DialogContent>
    </Dialog>}
    {dialog === "add" && <LeadForm initialSet={scope === "all" ? "raw" : scope} close={() => setDialog(null)} saved={added} />}
    {dialog === "import" && <ImportDialog demo={demo} close={() => setDialog(null)} imported={imported} />}
    {dialog === "library" && <SuggestionLibrary demo={demo} suggestions={suggestions} close={() => setDialog(null)} saved={next => {
      setSuggestions(next); setDialog(null); setNotice("Suggestion library saved.");
    }} />}
    <div className="announcer" role="status" aria-live="polite">
      {notice && <div className="notice"><span>{notice}</span><Button variant="ghost" size="sm" onClick={() => setNotice("")}>Dismiss</Button></div>}
    </div>
  </div>;
}
