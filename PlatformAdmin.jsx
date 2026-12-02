import { useCallback, useEffect, useMemo, useState } from "react";
import "./PlatformAdmin.css";

const API = (import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || "https://nela-backend-1kre.onrender.com")
  .replace(/\/+$/, "").replace(/\/chat$/i, "").replace(/\/api$/i, "");
const TOKEN_KEY = "nelaPlatformAdminToken";

async function adminRequest(path, token, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) throw new Error("Η σύνδεση έληξε. Συνδέσου ξανά.");
    throw new Error(data.message || data.error || "Η ενέργεια δεν ολοκληρώθηκε.");
  }
  return data;
}

const moneyDate = (value) => value ? new Intl.DateTimeFormat("el-GR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";
const statusLabel = (status) => ({ active: "Ενεργή", pending_review: "Σε έγκριση", rejected: "Απορρίφθηκε", suspended: "Σε αναστολή", confirmed: "Επιβεβαιωμένη", pending: "Σε αναμονή", cancelled: "Ακυρωμένη", completed: "Ολοκληρωμένη", no_show: "Δεν εμφανίστηκε" }[status] || status || "—");

export default function PlatformAdmin() {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY) || "");
  const [admin, setAdmin] = useState(null);
  const [email, setEmail] = useState("nelabusiness@outlook.com");
  const [password, setPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [diagnostics, setDiagnostics] = useState(null);
  const [health, setHealth] = useState(null);
  const [healthMs, setHealthMs] = useState(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    setToken("");
    setAdmin(null);
    setOverview(null);
    setBusinesses([]);
    setBookings([]);
    setDiagnostics(null);
  }, []);

  const loadOverview = useCallback(async (auth) => {
    const data = await adminRequest("/api/platform-admin/overview", auth);
    setOverview(data);
    return data;
  }, []);

  const loadPageData = useCallback(async (auth, selected) => {
    setLoading(true);
    setError("");
    try {
      if (selected === "businesses") {
        const data = await adminRequest("/api/platform-admin/businesses", auth);
        setBusinesses(data.businesses || []);
      } else if (selected === "bookings") {
        const data = await adminRequest("/api/platform-admin/bookings", auth);
        setBookings(data.bookings || []);
      } else if (selected === "testing") {
        const [diag, healthResult] = await Promise.all([
          adminRequest("/api/platform-admin/diagnostics", auth),
          (async () => {
            const start = performance.now();
            const response = await fetch(API + "/health", { cache: "no-store" });
            const elapsed = Math.round(performance.now() - start);
            return { ok: response.ok, status: response.status, elapsed, data: await response.json().catch(() => ({})) };
          })(),
        ]);
        setDiagnostics(diag);
        setHealth(healthResult.data);
        setHealthMs(healthResult.elapsed);
      }
    } catch (e) {
      setError(e.message);
      if (e.message.includes("σύνδεση έληξε")) logout();
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    if (!token) return;
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const me = await adminRequest("/api/platform-admin/me", token);
        if (!alive) return;
        setAdmin(me.admin);
        await loadOverview(token);
      } catch (e) {
        if (alive) {
          setError(e.message);
          logout();
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [token, loadOverview, logout]);

  useEffect(() => {
    if (token && page !== "overview") loadPageData(token, page);
  }, [token, page, loadPageData]);

  async function login(event) {
    event.preventDefault();
    setLoginBusy(true);
    setError("");
    try {
      const result = await adminRequest("/api/platform-admin/login", "", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      sessionStorage.setItem(TOKEN_KEY, result.token);
      setPassword("");
      setToken(result.token);
      setAdmin(result.admin);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoginBusy(false);
    }
  }

  async function changeBusinessStatus(id, status) {
    setError("");
    setNotice("");
    try {
      await adminRequest("/api/platform-admin/businesses/" + id + "/status", token, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setBusinesses((old) => old.map((b) => Number(b.id) === Number(id) ? { ...b, status } : b));
      await loadOverview(token);
      setNotice("Η κατάσταση της επιχείρησης ενημερώθηκε.");
    } catch (e) { setError(e.message); }
  }

  async function refresh() {
    setError("");
    try {
      if (page === "overview") await loadOverview(token);
      else await loadPageData(token, page);
      setNotice("Τα στοιχεία ανανεώθηκαν.");
    } catch (e) { setError(e.message); }
  }

  const filteredBusinesses = useMemo(() => businesses.filter((b) =>
    [b.display_name, b.owner_email, b.email, b.category, b.city, b.status].join(" ").toLowerCase().includes(search.toLowerCase())
  ), [businesses, search]);
  const filteredBookings = useMemo(() => bookings.filter((b) =>
    [b.customer_name, b.customer_email, b.business_name, b.service_name, b.status].join(" ").toLowerCase().includes(search.toLowerCase())
  ), [bookings, search]);

  if (!token || !admin) {
    return <main className="pa-login-shell">
      <section className="pa-login-card">
        <div className="pa-brand"><span className="pa-brand-mark">N</span><span><b>NELA</b><small>PLATFORM CONTROL</small></span></div>
        <div className="pa-kicker">SECURE ADMINISTRATOR ACCESS</div>
        <h1>Καλώς ήρθες πίσω.</h1>
        <p>Κεντρική διαχείριση της πλατφόρμας NELA.</p>
        <form onSubmit={login}>
          <label>Email διαχειριστή<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label>Κωδικός πρόσβασης<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          {error && <div className="pa-error">{error}</div>}
          <button className="pa-primary" disabled={loginBusy}>{loginBusy ? "Σύνδεση…" : "Σύνδεση στο Admin"}</button>
        </form>
        <div className="pa-login-foot">Η πρόσβαση είναι ιδιωτική και προορίζεται μόνο για τον ιδιοκτήτη της πλατφόρμας.</div>
      </section>
    </main>;
  }

  const nav = [
    ["overview", "Επισκόπηση", "⌂"],
    ["businesses", "Επιχειρήσεις", "▦"],
    ["bookings", "Κρατήσεις", "▣"],
    ["testing", "Testing Center", "⌁"],
  ];

  return <div className="pa-app">
    <aside className="pa-sidebar">
      <div className="pa-brand"><span className="pa-brand-mark">N</span><span><b>NELA</b><small>PLATFORM ADMIN</small></span></div>
      <div className="pa-side-label">CONTROL CENTER</div>
      <nav>{nav.map(([id, label, icon]) => <button key={id} className={page === id ? "active" : ""} onClick={() => { setPage(id); setSearch(""); }}><span>{icon}</span>{label}</button>)}</nav>
      <div className="pa-sidebar-bottom"><span className="pa-secure-dot" /> SECURE ADMIN SESSION<button onClick={logout}>↪ Αποσύνδεση</button></div>
    </aside>
    <main className="pa-main">
      <header className="pa-topbar"><div><span>PLATFORM</span><b>/ {nav.find((n) => n[0] === page)?.[1]}</b></div><div className="pa-top-actions"><span className="pa-admin-email">{admin.email}</span><button className="pa-refresh" onClick={refresh} disabled={loading}>↻</button></div></header>
      <div className="pa-content">
        {error && <div className="pa-alert">{error}</div>}
        {notice && <div className="pa-notice">{notice}</div>}
        {page === "overview" && <section>
          <div className="pa-heading"><div><div className="pa-kicker">PLATFORM OVERVIEW</div><h1>Κέντρο ελέγχου</h1><p>Η συνολική εικόνα της NELA, σε πραγματικό χρόνο από τη βάση δεδομένων.</p></div><span className="pa-live"><i /> LIVE DATA</span></div>
          {loading && !overview ? <div className="pa-loading">Φόρτωση στοιχείων…</div> : <>
            <div className="pa-stats">
              <article><span>Συνολικές επιχειρήσεις</span><b>{overview?.businesses?.total ?? "—"}</b><small>{overview?.businesses?.active ?? 0} ενεργές</small></article>
              <article><span>Προς έγκριση</span><b>{overview?.pendingApprovals ?? "—"}</b><small>Αιτήσεις επιχειρήσεων</small></article>
              <article><span>Συνολικές κρατήσεις</span><b>{overview?.bookings?.total ?? "—"}</b><small>{overview?.bookings?.confirmed ?? 0} επιβεβαιωμένες</small></article>
              <article><span>Πελάτες</span><b>{overview?.customers?.total ?? "—"}</b><small>Εγγεγραμμένοι λογαριασμοί</small></article>
              <article><span>Κρατήσεις σήμερα</span><b>{overview?.todayBookings ?? "—"}</b><small>Με βάση την ώρα server</small></article>
              <article><span>Σε αναστολή</span><b>{overview?.businesses?.suspended ?? "—"}</b><small>Επιχειρήσεις</small></article>
            </div>
            <div className="pa-panel"><div className="pa-panel-head"><div><h2>Πρόσφατες επιχειρήσεις</h2><p>Οι τελευταίες εγγραφές στην πλατφόρμα</p></div><button onClick={() => setPage("businesses")}>Όλες οι επιχειρήσεις →</button></div>
              <div className="pa-table-wrap"><table><thead><tr><th>Επιχείρηση</th><th>Κατηγορία</th><th>Πόλη</th><th>Κατάσταση</th><th>Εγγραφή</th></tr></thead><tbody>
                {(overview?.recentBusinesses || []).map((b) => <tr key={b.id}><td><b>{b.display_name}</b><small>#{b.id}</small></td><td>{b.category}</td><td>{b.city || "—"}</td><td><span className={"pa-status " + b.status}>{statusLabel(b.status)}</span></td><td>{moneyDate(b.created_at)}</td></tr>)}
                {!overview?.recentBusinesses?.length && <tr><td colSpan="5" className="pa-empty">Δεν υπάρχουν ακόμη εγγεγραμμένες επιχειρήσεις.</td></tr>}
              </tbody></table></div>
            </div>
          </>}
        </section>}

        {page === "businesses" && <section>
          <div className="pa-heading"><div><div className="pa-kicker">BUSINESS DIRECTORY</div><h1>Επιχειρήσεις</h1><p>Προβολή και έλεγχος των εγγεγραμμένων επιχειρήσεων.</p></div><span className="pa-count">{businesses.length} εγγραφές</span></div>
          <input className="pa-search" placeholder="Αναζήτηση επιχείρησης, email, κατηγορίας…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="pa-panel"><div className="pa-table-wrap"><table><thead><tr><th>Επιχείρηση</th><th>Ιδιοκτήτης</th><th>Κατηγορία / Πόλη</th><th>Συνδρομή</th><th>Κατάσταση</th><th>Διαχείριση</th></tr></thead><tbody>
            {filteredBusinesses.map((b) => <tr key={b.id}><td><b>{b.display_name}</b><small>Κωδικός {b.public_code || "—"}</small></td><td>{b.owner_email || b.email || "—"}</td><td>{b.category}<small>{b.city || "—"}</small></td><td>{b.plan_name || "—"}<small>{b.subscription_status || "—"}</small></td><td><span className={"pa-status " + b.status}>{statusLabel(b.status)}</span></td><td><select value={b.status} onChange={(e) => changeBusinessStatus(b.id, e.target.value)} aria-label={"Κατάσταση " + b.display_name}><option value="pending_review">Σε έγκριση</option><option value="active">Ενεργή</option><option value="rejected">Απορρίφθηκε</option><option value="suspended">Σε αναστολή</option></select></td></tr>)}
            {!filteredBusinesses.length && <tr><td colSpan="6" className="pa-empty">{loading ? "Φόρτωση…" : "Δεν βρέθηκαν επιχειρήσεις."}</td></tr>}
          </tbody></table></div></div>
        </section>}

        {page === "bookings" && <section>
          <div className="pa-heading"><div><div className="pa-kicker">GLOBAL BOOKINGS</div><h1>Όλες οι κρατήσεις</h1><p>Κρατήσεις από όλες τις επιχειρήσεις του NELA.</p></div><span className="pa-count">{bookings.length} εγγραφές</span></div>
          <input className="pa-search" placeholder="Αναζήτηση πελάτη, επιχείρησης ή υπηρεσίας…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="pa-panel"><div className="pa-table-wrap"><table><thead><tr><th>Πελάτης</th><th>Επιχείρηση</th><th>Υπηρεσία</th><th>Ημερομηνία</th><th>Κατάσταση</th></tr></thead><tbody>
            {filteredBookings.map((b) => <tr key={b.id}><td><b>{b.customer_name}</b><small>{b.customer_email || "—"}</small></td><td>{b.business_name}<small>#{b.public_code || b.id}</small></td><td>{b.service_name}</td><td>{moneyDate(b.starts_at)}</td><td><span className={"pa-status " + b.status}>{statusLabel(b.status)}</span></td></tr>)}
            {!filteredBookings.length && <tr><td colSpan="5" className="pa-empty">{loading ? "Φόρτωση…" : "Δεν βρέθηκαν κρατήσεις."}</td></tr>}
          </tbody></table></div></div>
        </section>}

        {page === "testing" && <section>
          <div className="pa-heading"><div><div className="pa-kicker">SYSTEM HEALTH & PERFORMANCE</div><h1>Testing Center</h1><p>Έλεγχος σύνδεσης, βάσης δεδομένων, AI και χρόνου απόκρισης.</p></div><button className="pa-primary pa-run" onClick={() => loadPageData(token, "testing")} disabled={loading}>{loading ? "Έλεγχος…" : "▶ Εκτέλεση ελέγχων"}</button></div>
          <div className="pa-test-grid">
            <article><span>Backend API</span><b className={health?.status === "ok" ? "good" : "bad"}>{health?.status === "ok" ? "Online" : health ? "Πρόβλημα" : "—"}</b><small>{healthMs != null ? healthMs + " ms χρόνος απόκρισης" : "Δεν έχει ελεγχθεί"}</small></article>
            <article><span>PostgreSQL</span><b className={diagnostics?.database?.status === "connected" ? "good" : "bad"}>{diagnostics?.database?.status === "connected" ? "Connected" : "—"}</b><small>{diagnostics?.database?.responseMs != null ? diagnostics.database.responseMs + " ms query" : "Έλεγχος βάσης"}</small></article>
            <article><span>AI Providers</span><b>{diagnostics?.ai?.configuredProviders?.length ?? "—"}</b><small>{diagnostics?.ai?.configuredProviders?.join(", ") || "Δεν βρέθηκαν ενεργά API keys"}</small></article>
            <article><span>Server uptime</span><b>{diagnostics?.backend?.uptimeSeconds != null ? Math.floor(diagnostics.backend.uptimeSeconds / 60) + " λεπτά" : "—"}</b><small>{diagnostics?.backend?.node || "Node.js"}</small></article>
          </div>
          <div className="pa-panel pa-test-note"><h2>Τι ελέγχει αυτό το εργαλείο</h2><ul><li>Αν το backend απαντά και πόσα milliseconds χρειάζεται.</li><li>Αν η PostgreSQL δέχεται ερωτήματα.</li><li>Ποιοι AI πάροχοι έχουν ρυθμιστεί στο backend (χωρίς εμφάνιση κλειδιών).</li><li>Πόση ώρα λειτουργεί ο server από την τελευταία εκκίνηση.</li></ul><p>Οι μετρήσεις ταχύτητας επηρεάζονται από τη σύνδεση και την περιοχή από όπου γίνεται ο έλεγχος. Δεν αποτελούν πλήρες load test.</p></div>
        </section>}
      </div>
      <footer className="pa-footer">NELA PLATFORM CONTROL · PRIVATE ADMINISTRATOR CONSOLE</footer>
    </main>
  </div>;
}
