import { useEffect, useMemo, useRef, useState } from "react";
import api from "./services/api";
const serif = "font-['Fraunces',serif]";
const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F5C57]";
const btnGhost = `rounded-xl border border-[#E3D8C8] bg-white px-4 py-2 text-sm text-[#2B2520] hover:bg-[#FAF5EC] ${focus}`;
const inputCls = `w-full rounded-xl border border-[#E3D8C8] bg-white px-4 py-3 text-sm font-semibold text-[#2B2520] ${focus}`;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];
const PALETTE = [
  ["bg-[#CFE3DB]", "bg-[#F1F6F3]"],
  ["bg-[#E3D9EE]", "bg-[#F7F4FA]"],
  ["bg-[#F4C9C0]", "bg-[#FCEFEC]"],
  ["bg-[#F5DAB8]", "bg-[#F9E4CC]"]
];
const TAG_COLORS = {
  Family: "bg-[#CFE3DB]",
  Food: "bg-[#F5DAB8]"
};
const pad = (n) => String(n).padStart(2, "0");
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const longDate = (key) =>
  fromKey(key).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
const shortDate = (key) =>
  fromKey(key).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const emptyForm = (date) => ({ date, title: "", description: "", tags: "" });
function buildMonthGrid(year, month) {
  const first = new Date(year, month, 1);
  const total = Math.ceil((first.getDay() + new Date(year, month + 1, 0).getDate()) / 7) * 7;
  return Array.from({ length: total }, (_, i) => {
    const date = new Date(year, month, 1 - first.getDay() + i);
    return { date, key: toKey(date), inMonth: date.getMonth() === month };
  });
}
const TABS = [
  ["calendar", "Calendar"],
  ["all", "All memories"],
  ["family", "Family sharing"],
];

const MENU_ID = "account-menu";

const ICON_PATHS = {
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zm-7 8a7 7 0 0114 0",
  settings:
    "M12 15a3 3 0 100-6 3 3 0 000 6zm7.4-3a7.4 7.4 0 00-.1-1.2l2-1.5-2-3.5-2.3.9a7.5 7.5 0 00-2-1.2L14.6 3h-4l-.4 2.5a7.5 7.5 0 00-2 1.2l-2.3-.9-2 3.5 2 1.5a7.4 7.4 0 000 2.4l-2 1.5 2 3.5 2.3-.9a7.5 7.5 0 002 1.2l.4 2.5h4l.4-2.5a7.5 7.5 0 002-1.2l2.3.9 2-3.5-2-1.5c.1-.4.1-.8.1-1.2z",
  help: "M9.5 9a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.2M12 17h.01M12 21a9 9 0 100-18 9 9 0 000 18z",
  logout: "M15 17l5-5-5-5M20 12H9M12 21H5a1 1 0 01-1-1V4a1 1 0 011-1h7",
};

function MenuIcon({ name }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-[#6F665C]"
      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

function Avatar({ user, className = "" }) {
  if (user.avatarUrl) {
    return <img src={user.avatarUrl} alt="" className={`rounded-full object-cover ${className}`} />;
  }
  return (
    <span aria-hidden="true"
      className={`grid place-items-center rounded-full bg-[#F3C9BF] font-bold text-[#2B2520] ${className}`}>
      {user.initials}
    </span>
  );
}

const menuItemCls =
  "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-[#2B2520] hover:bg-[#FAF5EC] focus-visible:bg-[#FAF5EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5C57]";

function Header({
  screen,
  onNavigate,
  onAdd,
  count,
  user = { name: "My account", initials: "MR" }, // { name, email?, initials, avatarUrl? }
  onProfile,
  onSettings,
  onHelp,
  onSignOut,
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const items = [
    onProfile && { label: "View profile", icon: "user", run: onProfile },
    onSettings && { label: "Settings", icon: "settings", run: onSettings },
    onHelp && { label: "Help and support", icon: "help", run: onHelp },
  ].filter(Boolean);

  function close(returnFocus = false) {
    setOpen(false);
    if (returnFocus && triggerRef.current) triggerRef.current.focus();
  }

  function choose(run) {
    close();
    run();
  }

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // Move focus into the menu when it opens
  useEffect(() => {
    if (!open || !menuRef.current) return;
    const first = menuRef.current.querySelector('[role="menuitem"]');
    (first || menuRef.current).focus();
  }, [open]);

  function onMenuKeyDown(e) {
    const els = [...menuRef.current.querySelectorAll('[role="menuitem"]')];
    const i = els.indexOf(document.activeElement);
    if (e.key === "Escape") {
      e.preventDefault();
      close(true);
    } else if (e.key === "Tab") {
      setOpen(false);
    } else if (e.key === "ArrowDown" && els.length) {
      e.preventDefault();
      els[(i + 1) % els.length].focus();
    } else if (e.key === "ArrowUp" && els.length) {
      e.preventDefault();
      els[(i - 1 + els.length) % els.length].focus();
    } else if (e.key === "Home" && els.length) {
      e.preventDefault();
      els[0].focus();
    } else if (e.key === "End" && els.length) {
      e.preventDefault();
      els[els.length - 1].focus();
    }
  }

  const memoriesLabel = `${count} ${count === 1 ? "memory" : "memories"} saved`;

  return (
    <header>
      <div className="flex items-center justify-between border-b border-[#EDE3D3] px-6 py-3 sm:px-10">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="grid h-7 w-7 place-items-center rounded-md bg-[#1F5C57]">
            <span className="h-2 w-2 rounded-full bg-white" />
          </span>
          <span className={`${serif} text-2xl font-semibold text-[#2B2520]`}>Alaala</span>
        </div>

        <nav aria-label="Main" className="hidden gap-8 text-sm sm:flex">
          {TABS.map(([id, label]) => {
            const active = screen === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onNavigate(id)}
                className={`-mb-[13px] border-b-2 py-3 ${focus} ${
                  active
                    ? "border-[#1F5C57] font-semibold text-[#1F5C57]"
                    : "border-transparent text-[#6F665C] hover:text-[#2B2520]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onAdd}
            aria-label="Add memory"
            className={`rounded-xl bg-[#1F5C57] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#184a46] ${focus}`}
          >
            <span aria-hidden="true">+</span>
            <span className="ml-1 hidden sm:inline">Add memory</span>
          </button>

          <div ref={wrapRef} className="relative">
            <button
              ref={triggerRef}
              type="button"
              aria-label="Account menu"
              aria-haspopup="menu"
              aria-expanded={open}
              aria-controls={open ? MENU_ID : undefined}
              onClick={() => setOpen((o) => !o)}
              className={`relative rounded-full ${focus} ${open ? "ring-2 ring-[#1F5C57]" : "hover:ring-2 hover:ring-[#1F5C57]/60"}`}
            >
              <Avatar user={user} className="h-10 w-10 text-sm" />
              {/* Small chevron badge, as on Facebook, signals that this opens a menu */}
              <span aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full border border-[#EDE3D3] bg-white">
                <svg viewBox="0 0 12 12" className={`h-2.5 w-2.5 text-[#2B2520] transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
                  fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.5 4.5L6 8l3.5-3.5" />
                </svg>
              </span>
            </button>

            {open && (
              <div
                ref={menuRef}
                id={MENU_ID}
                role="menu"
                aria-label="Account"
                tabIndex={-1}
                onKeyDown={onMenuKeyDown}
                className="absolute right-0 top-full z-20 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#EDE3D3] bg-white p-2 shadow-lg focus:outline-none"
              >
                {/* Profile card */}
                <div className="flex items-center gap-3 rounded-xl bg-[#FAF5EC] p-3">
                  <Avatar user={user} className="h-12 w-12 text-base" />
                  <div className="min-w-0">
                    <p className={`${serif} truncate text-lg leading-tight text-[#2B2520]`}>{user.name}</p>
                    <p className="truncate text-sm text-[#6F665C]">{user.email || memoriesLabel}</p>
                  </div>
                </div>
                {user.email && <p className="px-3 pb-1 pt-2 text-xs text-[#6F665C]">{memoriesLabel}</p>}

                {items.length > 0 && (
                  <div className="mt-1 border-t border-[#EDE3D3] pt-1">
                    {items.map(({ label, icon, run }) => (
                      <button key={label} type="button" role="menuitem" tabIndex={-1}
                        onClick={() => choose(run)} className={menuItemCls}>
                        <MenuIcon name={icon} />
                        {label}
                      </button>
                    ))}
                  </div>
                )}

                {onSignOut && (
                  <div className="mt-1 border-t border-[#EDE3D3] pt-1">
                    <button type="button" role="menuitem" tabIndex={-1}
                      onClick={() => choose(onSignOut)} className={menuItemCls}>
                      <MenuIcon name="logout" />
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile nav sits in the page flow so it never covers content */}
      <nav aria-label="Main (mobile)" className="flex border-b border-[#EDE3D3] bg-[#FAF5EC] text-sm sm:hidden">
        {TABS.map(([id, label]) => {
          const active = screen === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => onNavigate(id)}
              className={`flex-1 border-b-2 py-3 ${focus} ${
                active ? "border-[#1F5C57] font-semibold text-[#1F5C57]" : "border-transparent text-[#6F665C]"
              }`}
            >
              {label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
function AllMemories({ memories, onOpen, onCreate }) {
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("all");

  // memories already arrive sorted newest first from the API
  const years = useMemo(
    () => [...new Set(memories.map((m) => m.date.slice(0, 4)))],
    [memories]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return memories.filter(
      (m) =>
        (year === "all" || m.date.startsWith(year)) &&
        (!q || m.title.toLowerCase().includes(q))
    );
  }, [memories, query, year]);

  // Map keeps insertion order (newest first) regardless of key shape
  const groups = useMemo(() => {
    const map = new Map();
    for (const m of filtered) {
      const label = `${MONTHS[Number(m.date.slice(5, 7)) - 1]} ${m.date.slice(0, 4)}`;
      if (!map.has(label)) map.set(label, []);
      map.get(label).push(m);
    }
    return [...map.entries()];
  }, [filtered]);

  const isFiltering = query.trim() !== "" || year !== "all";

  const chip = (active) =>
    `rounded-full border px-3 py-1.5 text-sm transition-colors ${focus} ${
      active
        ? "border-[#2B2520] bg-[#2B2520] text-white"
        : "border-[#EDE3D3] bg-white text-[#6F665C] hover:bg-[#FAF5EC]"
    }`;

  return (
    <main className="px-6 py-8 sm:px-10">
      <header className="mb-6">
        <h1 className={`${serif} text-4xl font-semibold text-[#2B2520]`}>All memories</h1>
        {memories.length > 0 && (
          <p className="mt-1 text-sm text-[#6F665C]">
            {memories.length} {memories.length === 1 ? "memory" : "memories"}
          </p>
        )}
      </header>

      {memories.length > 0 && (
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by year">
            <button type="button" className={chip(year === "all")} aria-pressed={year === "all"}
              onClick={() => setYear("all")}>
              All years
            </button>
            {years.map((y) => (
              <button key={y} type="button" className={chip(year === y)} aria-pressed={year === y}
                onClick={() => setYear(y)}>
                {y}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="memory-search" className="sr-only">Search memories by title</label>
            <input
              id="memory-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title"
              className={`w-full rounded-full border border-[#EDE3D3] bg-white px-4 py-2 text-sm text-[#2B2520] placeholder:text-[#6F665C] sm:w-64 ${focus}`}
            />
          </div>
        </div>
      )}

      {/* Empty: nothing saved yet */}
      {memories.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#EDE3D3] bg-[#FAF5EC] px-6 py-12 text-center">
          <p className={`${serif} text-xl text-[#2B2520]`}>No memories yet</p>
          <p className="mt-1 text-[#6F665C]">Add a photo and a few words to save your first one.</p>
          {onCreate && (
            <button type="button" onClick={onCreate}
              className={`mt-5 rounded-full bg-[#2B2520] px-5 py-2 text-sm font-medium text-white hover:bg-[#3d352d] ${focus}`}>
              Add a memory
            </button>
          )}
        </div>
      )}

      {/* Empty: filters matched nothing */}
      {memories.length > 0 && filtered.length === 0 && (
        <div className="py-12 text-center" role="status">
          <p className={`${serif} text-xl text-[#2B2520]`}>No matching memories</p>
          <p className="mt-1 text-[#6F665C]">Try a different title or year.</p>
          <button type="button" onClick={() => { setQuery(""); setYear("all"); }}
            className={`mt-4 rounded-full border border-[#EDE3D3] bg-white px-4 py-2 text-sm text-[#2B2520] hover:bg-[#FAF5EC] ${focus}`}>
            Clear filters
          </button>
        </div>
      )}

      {groups.map(([label, items]) => (
        <section key={label} className="mb-10" aria-labelledby={`month-${label.replace(/\s/g, "-")}`}>
          {/* Sticky so you always know which month you're in while scrolling */}
          <div className="sticky top-0 z-10 -mx-6 mb-4 flex items-baseline gap-3 border-b border-[#EDE3D3] bg-[#FFFDF9]/90 px-6 py-2 backdrop-blur sm:-mx-10 sm:px-10">
            <h2 id={`month-${label.replace(/\s/g, "-")}`} className={`${serif} text-xl text-[#2B2520]`}>
              {label}
            </h2>
            <span className="text-sm text-[#6F665C]">
              {items.length} {items.length === 1 ? "memory" : "memories"}
            </span>
          </div>

          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => onOpen(m)}
                  aria-label={`Open memory: ${m.title}, ${longDate(m.date)}`}
                  className={`group block w-full overflow-hidden rounded-2xl border border-[#EDE3D3] bg-white p-3 text-left transition-shadow hover:bg-[#FAF5EC] hover:shadow-md ${focus}`}
                >
                  <div className="overflow-hidden rounded-xl">
                    <Photo
                      src={m.image_url}
                      label={m.title}
                      className="h-44 w-full transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                  </div>
                  <p className="mt-3 text-xs text-[#6F665C]">{longDate(m.date)}</p>
                  <p className={`${serif} line-clamp-2 text-lg leading-snug text-[#2B2520]`}>{m.title}</p>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {isFiltering && filtered.length > 0 && (
        <p className="sr-only" role="status">
          Showing {filtered.length} of {memories.length} memories
        </p>
      )}
    </main>
  );
}

function FamilySharing({ memories }) {
  const [id, setId] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null); // { kind: "success" | "error" | "info", text }

  const chosen = memories.find((m) => String(m.id) === id);
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  // The exact text that will be sent, shown back to the person before they send it
  const message = useMemo(() => {
    if (!chosen) return "";
    const parts = [`${chosen.title} (${longDate(chosen.date)})`];
    if (note.trim()) parts.push(note.trim());
    if (chosen.description) parts.push(chosen.description);
    return parts.join("\n\n");
  }, [chosen, note]);

  // Clear the old result when the selection changes, and let success messages fade
  useEffect(() => setStatus(null), [id]);
  useEffect(() => {
    if (status?.kind !== "success") return;
    const t = setTimeout(() => setStatus(null), 5000);
    return () => clearTimeout(t);
  }, [status]);

  async function copy() {
    if (!chosen) return;
    setBusy(true);
    try {
      await navigator.clipboard.writeText(message);
      setStatus({ kind: "success", text: "Copied. Paste it into a message to your family." });
    } catch {
      setStatus({ kind: "error", text: "Couldn't copy automatically. Select the preview text and copy it by hand." });
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    if (!chosen) return;
    if (!canNativeShare) return copy();
    setBusy(true);
    try {
      await navigator.share({ title: chosen.title, text: message });
      setStatus({ kind: "success", text: "Shared." });
    } catch (err) {
      // Closing the share sheet is a normal choice, not a failure
      if (err?.name === "AbortError") {
        setStatus({ kind: "info", text: "Sharing cancelled. Nothing was sent." });
      } else {
        setStatus({ kind: "error", text: "Sharing failed. Try Copy text instead." });
      }
    } finally {
      setBusy(false);
    }
  }

  const statusStyle = {
    success: "border-[#CFE3CF] bg-[#F1F8F0] text-[#2F5B2F]",
    error: "border-[#EBC9C2] bg-[#FDF3F1] text-[#8A2E22]",
    info: "border-[#EDE3D3] bg-[#FAF5EC] text-[#6F665C]",
  };

  return (
    <main className="px-6 py-8 sm:px-10">
      <header className="mb-8 max-w-2xl">
        <h1 className={`${serif} text-4xl font-semibold text-[#2B2520]`}>Share with family</h1>
        <p className="mt-2 text-[#6F665C]">
          Pick a memory, add a personal note if you like, then send it through any app on your device.
        </p>
      </header>

      {memories.length === 0 ? (
        <div className="max-w-2xl rounded-2xl border border-dashed border-[#EDE3D3] bg-[#FAF5EC] px-6 py-12 text-center">
          <p className={`${serif} text-xl text-[#2B2520]`}>Nothing to share yet</p>
          <p className="mt-1 text-[#6F665C]">Save a memory first, then come back to send it to your family.</p>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          {/* Step 1: choose */}
          <fieldset>
            <legend className={`${serif} mb-3 text-xl text-[#2B2520]`}>Choose a memory</legend>
            <div className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
              {memories.map((m) => {
                const value = String(m.id);
                return (
                  <div key={value}>
                    <input
                      type="radio"
                      id={`share-${value}`}
                      name="memory"
                      value={value}
                      checked={id === value}
                      onChange={() => setId(value)}
                      className="peer sr-only"
                    />
                    <label
                      htmlFor={`share-${value}`}
                      className="flex cursor-pointer items-center gap-3 rounded-2xl border border-[#EDE3D3] bg-white p-2.5 hover:bg-[#FAF5EC] peer-checked:border-[#2B2520] peer-checked:bg-[#FAF5EC] peer-checked:ring-1 peer-checked:ring-[#2B2520] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#2B2520]"
                    >
                      <Photo src={m.image_url} label={m.title} className="h-14 w-14 shrink-0 rounded-xl" />
                      <span className="min-w-0">
                        <span className="block text-xs text-[#6F665C]">{longDate(m.date)}</span>
                        <span className={`${serif} block truncate text-base text-[#2B2520]`}>{m.title}</span>
                      </span>
                    </label>
                  </div>
                );
              })}
            </div>
          </fieldset>

          {/* Step 2: review and send */}
          <section aria-labelledby="share-preview-heading">
            <h2 id="share-preview-heading" className={`${serif} mb-3 text-xl text-[#2B2520]`}>
              Review and send
            </h2>

            {!chosen ? (
              <div className="rounded-2xl border border-dashed border-[#EDE3D3] bg-[#FAF5EC] px-6 py-10 text-center text-[#6F665C]">
                Choose a memory to see what your family will receive.
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label htmlFor="share-note" className="mb-1 block text-sm text-[#2B2520]">
                    Personal note <span className="text-[#6F665C]">(optional)</span>
                  </label>
                  <textarea
                    id="share-note"
                    rows={2}
                    maxLength={240}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Thinking of you. This was such a good day."
                    className={`w-full resize-none rounded-xl border border-[#EDE3D3] bg-white px-3 py-2 text-sm text-[#2B2520] placeholder:text-[#6F665C] ${focus}`}
                  />
                </div>

                <div>
                  <p className="mb-1 text-sm text-[#2B2520]">What they'll receive</p>
                  <div
                    tabIndex={0}
                    className={`max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#EDE3D3] bg-[#FAF5EC] px-4 py-3 text-sm leading-relaxed text-[#2B2520] ${focus}`}
                  >
                    {message}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={share}
                    disabled={busy}
                    className={`rounded-full bg-[#2B2520] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#3d352d] disabled:opacity-60 ${focus}`}
                  >
                    {busy ? "Sending…" : canNativeShare ? "Share memory" : "Copy text"}
                  </button>
                  {canNativeShare && (
                    <button
                      type="button"
                      onClick={copy}
                      disabled={busy}
                      className={`rounded-full border border-[#EDE3D3] bg-white px-5 py-2.5 text-sm font-medium text-[#2B2520] hover:bg-[#FAF5EC] disabled:opacity-60 ${focus}`}
                    >
                      Copy text
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Always mounted so screen readers announce changes */}
            <div role="status" aria-live="polite" className="mt-4 min-h-[2.5rem]">
              {status && (
                <p className={`rounded-xl border px-4 py-2.5 text-sm ${statusStyle[status.kind]}`}>{status.text}</p>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
function Photo({ src, label, className = "" }) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#F5D9B7] to-[#F0B25E] ${className}`}
    >
      {src && <img src={src} alt={label} className="h-full w-full object-cover" />}
    </div>
  );
}

function TagChip({ tag }) {
  return (
    <span className={`rounded-full px-3 py-1 text-xs text-[#2B2520] ${TAG_COLORS[tag] || "bg-[#E3D9EE]"}`}>
      {tag}
    </span>
  );
}
function CalendarView({ memories, view, setView, viewDate, setViewDate, selectedKey, setSelectedKey, onEdit, onDelete, onAddForDay, message }) {
  const byDate = useMemo(() => {
    const map = {};
    memories.forEach((m) => { (map[m.date] ||= []).push(m); });
    return map;
  }, [memories]);
  const { year, month } = viewDate;
  const grid = useMemo(() => buildMonthGrid(year, month), [year, month]);
  const todayKey = toKey(new Date());
  const monthPrefix = `${year}-${pad(month + 1)}`;
  const monthCount = memories.filter((m) => m.date.startsWith(monthPrefix)).length;
  const selected = (byDate[selectedKey] || [])[0];
  const lastYearKey = `${fromKey(selectedKey).getFullYear() - 1}-${selectedKey.slice(5)}`;
  const lastYear = (byDate[lastYearKey] || [])[0];
  function shiftMonth(delta) {
    const d = new Date(year, month + delta, 1);
    setViewDate({ year: d.getFullYear(), month: d.getMonth() });
  }
  return (
    <main className="grid gap-8 px-6 py-8 sm:px-10 lg:grid-cols-[1fr_360px]">
      <section aria-label="Calendar">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className={`${serif} text-4xl font-semibold text-[#2B2520]`}>
              {MONTHS[month]} {year}
            </h1>
            <p className="mt-1 text-sm text-[#6F665C]">
              {monthCount} {monthCount === 1 ? "memory" : "memories"} this month
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" aria-label="Previous month" onClick={() => shiftMonth(-1)} className={btnGhost}>‹</button>
            <button type="button" aria-label="Next month" onClick={() => shiftMonth(1)} className={btnGhost}>›</button>
            {["Month", "Year"].map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={`${btnGhost} ${view === v ? "border-[#1F5C57] font-semibold" : ""}`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
        {view === "Month" ? (
          <div className="overflow-x-auto rounded-2xl border border-[#EDE3D3] bg-white">
            <div className="grid min-w-[640px] grid-cols-7" role="grid" aria-label={`${MONTHS[month]} ${year}`}>
              {DAYS.map((d) => (
                <div key={d} role="columnheader" className="border-b border-r border-[#EDE3D3] px-3 py-3 text-xs font-semibold tracking-wide text-[#6F665C] last:border-r-0">
                  {d.toUpperCase()}
                </div>
              ))}

              {grid.map(({ date, key, inMonth }) => {
                const items = inMonth ? byDate[key] || [] : [];
                const first = items[0];
                const [cellBg, chipBg] = first ? PALETTE[first.id % PALETTE.length] : ["", ""];
                const isSelected = key === selectedKey;
                const isToday = key === todayKey;
                return (
                  <button
                    key={key}
                    type="button"
                    role="gridcell"
                    aria-selected={isSelected}
                    aria-label={`${longDate(key)}${first ? `, ${first.title}` : ""}`}
                    onClick={() => setSelectedKey(key)}
                    className={`min-h-[104px] border-b border-r border-[#EDE3D3] p-2 text-left align-top ${focus}
                      ${isSelected ? "outline outline-1 -outline-offset-1 outline-[#1F5C57]" : ""}
                      ${isSelected && !first ? "" : cellBg}`}
                  >
                    <span
                      className={`grid h-6 w-6 place-items-center rounded-full text-sm font-bold
                        ${isToday ? "bg-[#1F5C57] text-white" : inMonth ? "text-[#2B2520]" : "font-medium text-[#8D8478]"}`}
                    >
                      {date.getDate()}
                    </span>
                    {first && (
                      <span className={`mt-1 block rounded-lg px-2 py-1.5 text-xs leading-snug text-[#2B2520] ${isSelected ? "bg-[#F5DAB8]" : chipBg}`}>
                        {first.title}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {MONTHS.map((name, i) => {
              const count = memories.filter((m) => m.date.startsWith(`${year}-${pad(i + 1)}`)).length;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => { setViewDate({ year, month: i }); setView("Month"); }}
                  className={`rounded-2xl border border-[#EDE3D3] bg-white p-4 text-left hover:bg-[#FAF5EC] ${focus}`}
                >
                  <span className={`${serif} block text-lg text-[#2B2520]`}>{name}</span>
                  <span className="text-sm text-[#6F665C]">{count} {count === 1 ? "memory" : "memories"}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>
      <aside aria-label="Selected day" className="h-fit rounded-2xl border border-[#EDE3D3] bg-white p-5">
        <p className="text-xs font-semibold tracking-wide text-[#6F665C]">
          {fromKey(selectedKey).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }).toUpperCase()}
        </p>
        {selected ? (
          <>
            <h2 className={`${serif} mt-1 text-3xl font-semibold text-[#2B2520]`}>{selected.title}</h2>
            <div className="relative mt-4">
              <Photo src={selected.image_url} label={selected.title} className="h-52" />
              <span className="absolute bottom-3 left-3 rounded-md bg-[#FBF5EA] px-2 py-1 text-xs text-[#2B2520]">
                Photo from your phone
              </span>
            </div>
            {selected.description && (
              <p className="mt-4 text-[15px] leading-relaxed text-[#2B2520]">{selected.description}</p>
            )}
            {selected.tags?.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {selected.tags.map((t) => <TagChip key={t} tag={t} />)}
              </div>
            )}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button type="button" onClick={() => onEdit(selected)} className={`rounded-xl bg-[#1F5C57] py-2.5 text-sm font-bold text-white hover:bg-[#184a46] ${focus}`}>
                Edit
              </button>
              <button type="button" onClick={() => onDelete(selected.id)} className={`rounded-xl border border-[#B5402B] py-2.5 text-sm font-bold text-[#B5402B] hover:bg-[#FCEFEC] ${focus}`}>
                Delete
              </button>
            </div>
          </>
        ) : (
          <div className="py-8">
            <h2 className={`${serif} text-2xl font-semibold text-[#2B2520]`}>No memory yet</h2>
            <p className="mt-2 text-sm text-[#6F665C]">Nothing is saved for this day. Add one to keep it.</p>
          </div>
        )}
        {(!selected || lastYear) && (
        <div className="mt-5 border-t border-[#EDE3D3] pt-4 text-sm">
          <p className="font-bold text-[#2B2520]">On this day</p>

          {lastYear && (
            <p className="text-[#6F665C]">
              {shortDate(lastYearKey)} · A year ago: {lastYear.title}
            </p>
          )}

          {!selected && (
            <p className="text-[#6F665C]">
              {shortDate(selectedKey)} · No memory saved yet
            </p>
          )}
        </div>
      )}
        {message && <p role="status" className="mt-4 text-sm text-[#1F5C57]">{message}</p>}
      </aside>
    </main>
  );
}
function MemoryForm({ initial, editing, saving, message, onSave, onCancel, onDelete }) {
  const [form, setForm] = useState(initial.form);
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState(initial.imageUrl || "");
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);
  useEffect(() => () => { if (preview.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);
  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }
  function pickFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
  }

  function submit(e) {
    e.preventDefault();
    onSave(form, photo);
  }

  return (
    <main className="px-6 py-8 sm:px-10">
      <h1 className={`${serif} mb-6 text-4xl font-semibold text-[#2B2520]`}>
        {editing ? "Edit memory" : "Add memory"}
      </h1>

      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <Photo src={preview} label="Memory photo" className="h-[380px]" />
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); pickFile(e.dataTransfer.files[0]); }}
            className={`mt-4 rounded-2xl border border-dashed border-[#1F5C57] p-5 text-center ${dragging ? "bg-[#E8F1EE]" : "bg-white"}`}
          >
            <p className="text-sm font-bold text-[#2B2520]">{editing ? "Replace or add photos" : "Add photos"}</p>
            <p className="mt-1 text-sm text-[#6F665C]">Drag here, or choose from your phone or computer</p>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => pickFile(e.target.files[0])}
            />
            <button
              type="button"
              onClick={() => fileRef.current.click()}
              className={`mt-3 rounded-xl border border-[#1F5C57] bg-white px-5 py-2 text-sm font-bold text-[#1F5C57] hover:bg-[#E8F1EE] ${focus}`}
            >
              Choose photos
            </button>
          </div>
        </div>

        <form onSubmit={submit} className="grid content-start gap-4">
          <label className="grid gap-1.5 text-xs font-bold text-[#2B2520]">
            Date
            <input name="date" type="date" value={form.date} onChange={handleChange} required className={inputCls} />
          </label>
          <label className="grid gap-1.5 text-xs font-bold text-[#2B2520]">
            Title
            <input name="title" value={form.title} onChange={handleChange} maxLength={150} required className={inputCls} />
          </label>
          <label className="grid gap-1.5 text-xs font-bold text-[#2B2520]">
            Description
            <textarea name="description" rows={6} value={form.description} onChange={handleChange} className={inputCls} />
          </label>
          <label className="grid gap-1.5 text-xs font-bold text-[#2B2520]">
            <span>Tags <span className="font-normal text-[#6F665C]">(optional, separated by commas)</span></span>
            <input name="tags" value={form.tags} onChange={handleChange} placeholder="Family, Food" className={inputCls} />
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={saving} className={`rounded-xl bg-[#1F5C57] px-6 py-3 text-sm font-bold text-white hover:bg-[#184a46] disabled:opacity-50 ${focus}`}>
              {saving ? "Saving..." : editing ? "Save changes" : "Save memory"}
            </button>
            <button type="button" onClick={onCancel} className={`${btnGhost} py-3`}>Cancel</button>
            {editing && (
              <button
                type="button"
                onClick={onDelete}
                className={`ml-auto rounded-xl border border-[#B5402B] px-6 py-3 text-sm font-bold text-[#B5402B] hover:bg-[#FCEFEC] ${focus}`}
              >
                Delete memory
              </button>
            )}
          </div>

          {message && <p role="status" className="text-sm text-[#B5402B]">{message}</p>}
        </form>
      </div>
    </main>
  );
}
function AuthScreen({ onAuthed }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    try {
      setBusy(true);
      setError("");
      const { data } = await api.post(`/auth/${mode}`, form);
      localStorage.setItem("alaala_token", data.token);
      onAuthed(data.user);
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#FAF5EC] px-6">
      <form onSubmit={submit} className="grid w-full max-w-sm gap-4 rounded-2xl border border-[#EDE3D3] bg-white p-6">
        <h1 className={`${serif} text-3xl font-semibold text-[#2B2520]`}>
          {mode === "login" ? "Welcome back" : "Create your account"}
        </h1>
        {mode === "register" && (
          <input name="name" placeholder="Your name" value={form.name} onChange={change} required className={inputCls} />
        )}
        <input name="email" type="email" placeholder="Email" value={form.email} onChange={change} required className={inputCls} />
        <input name="password" type="password" placeholder="Password (8+ characters)" value={form.password} onChange={change} required minLength={8} className={inputCls} />
        {error && <p role="alert" className="text-sm text-[#B5402B]">{error}</p>}
        <button disabled={busy} className={`rounded-xl bg-[#1F5C57] py-3 text-sm font-bold text-white disabled:opacity-50 ${focus}`}>
          {busy ? "Please wait..." : mode === "login" ? "Sign in" : "Sign up"}
        </button>
        <button type="button" className="text-sm text-[#1F5C57]"
          onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
          {mode === "login" ? "New here? Create an account" : "Already have an account? Sign in"}
        </button>
      </form>
    </main>
  );
}
/* ---------- app (state + API logic carried over from ShopEasy) ---------- */

function App() {
  const today = new Date();
  const [memories, setMemories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [screen, setScreen] = useState("calendar"); // "calendar" | "form"
  const [view, setView] = useState("Month");
  const [viewDate, setViewDate] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selectedKey, setSelectedKey] = useState(toKey(today));
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  async function loadMemories() {
    try {
      setLoading(true);
      setError("");
      const response = await api.get("/memories");
      setMemories(response.data);
    } catch (err) {
      console.error("Failed to load memories:", err);
      setError("Unable to load memories. Please check the server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!localStorage.getItem("alaala_token")) return setAuthChecked(true);
    api.get("/auth/me")
      .then((r) => setUser(r.data.user))
      .catch(() => localStorage.removeItem("alaala_token"))
      .finally(() => setAuthChecked(true));
  }, []);
  useEffect(() => { if (user) loadMemories(); }, [user]);

  async function handleSave(form, photo) {
    try {
      setSaving(true);
      setMessage("");

      const body = new FormData();
      body.append("date", form.date);
      body.append("title", form.title.trim());
      body.append("description", form.description);
      body.append(
        "tags",
        JSON.stringify(form.tags.split(",").map((t) => t.trim()).filter(Boolean))
      );
      if (photo) body.append("photo", photo);

      if (editingId !== null) {
        await api.put(`/memories/${editingId}`, body);
      } else {
        await api.post("/memories", body);
      }

      setSelectedKey(form.date);
      setViewDate({ year: Number(form.date.slice(0, 4)), month: Number(form.date.slice(5, 7)) - 1 });
      setEditingId(null);
      setScreen("calendar");
      setMessage(editingId !== null ? "Memory updated." : "Memory saved.");
      await loadMemories();
    } catch (err) {
      setMessage(err.response?.data?.message || "Unable to save changes.");
    } finally {
      setSaving(false);
    }
  }
  function handleSignOut() {
    localStorage.removeItem("alaala_token");
    setUser(null);
    setMemories([]);
    setScreen("calendar");
  }
  function handleAdd() {
    setEditingId(null);
    setMessage("");
    setScreen("form");
  }

  function handleEdit(memory) {
    setEditingId(memory.id);
    setMessage("");
    setScreen("form");
  }

  function handleCancel() {
    setEditingId(null);
    setMessage("");
    setScreen("calendar");
  }
  function handleNavigate(next) {
    setMessage("");
    setEditingId(null);
    setScreen(next);
  }

  function handleOpenMemory(m) {
    setSelectedKey(m.date);
    setViewDate({ year: Number(m.date.slice(0, 4)), month: Number(m.date.slice(5, 7)) - 1 });
    setView("Month");
    setScreen("calendar");
  }

  function handleAddForDate(key) {
    setSelectedKey(key);
    handleAdd();
  }
  async function handleDelete(id) {
    const confirmed = window.confirm("Are you sure you want to delete this memory?");
    if (!confirmed) return;

    try {
      setMessage("");
      await api.delete(`/memories/${id}`);
      setEditingId(null);
      setScreen("calendar");
      setMessage("Memory deleted.");
      await loadMemories();
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to delete memory.");
    }
  }

  const editingMemory = memories.find((m) => m.id === editingId);
  const formInitial = editingMemory
    ? {
        form: {
          date: editingMemory.date,
          title: editingMemory.title,
          description: editingMemory.description || "",
          tags: (editingMemory.tags || []).join(", ")
        },
        imageUrl: editingMemory.image_url || ""
      }
    : { form: emptyForm(selectedKey), imageUrl: "" };

  let body;
if (loading && memories.length === 0) {
  body = <p className="p-10 text-[#6F665C]">Loading memories...</p>;
} else if (error) {
  body = <p role="alert" className="p-10 text-[#B5402B]">{error}</p>;
} else if (screen === "form") {
  body = (
    <MemoryForm
      key={editingId ?? "new"}
      initial={formInitial}
      editing={editingId !== null}
      saving={saving}
      message={message}
      onSave={handleSave}
      onCancel={handleCancel}
      onDelete={() => handleDelete(editingId)}
    />
  );
} else if (screen === "all") {
  body = <AllMemories memories={memories} onOpen={handleOpenMemory} />;
} else if (screen === "family") {
  body = <FamilySharing memories={memories} />;
} else {
  body = (
    <CalendarView
      memories={memories}
      view={view}
      setView={setView}
      viewDate={viewDate}
      setViewDate={setViewDate}
      selectedKey={selectedKey}
      setSelectedKey={setSelectedKey}
      onEdit={handleEdit}
      onDelete={handleDelete}
      onAddForDay={handleAddForDate}
      message={message}
    />
  );
}
  if (!authChecked) return <p className="p-10 text-[#6F665C]">Loading...</p>;
  if (!user) return <AuthScreen onAuthed={setUser} />;
  return (
    <div className="min-h-screen bg-[#FAF5EC] font-['Inter',sans-serif] text-[#2B2520]">
      <Header
        screen={screen}
        onNavigate={handleNavigate}
        onAdd={handleAdd}
        count={memories.length}
        user={user}
        onSignOut={handleSignOut}
      />
      {body}
    </div>
  );
}
export default App;