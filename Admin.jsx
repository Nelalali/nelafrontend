import { useEffect, useMemo, useState } from "react";
import { NELA_MARK_DATA } from "./NelaLogo.js";
import "./Admin.css";

const API_BASE_URL = (import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || "https://nela-backend-1kre.onrender.com").replace(/\/+$/, "").replace(/\/chat$/i, "").replace(/\/api$/i, "");
const SUPPORT_ENDPOINT = API_BASE_URL + "/support";
async function ownerApi(path, options = {}) {
  const token=localStorage.getItem("nelaBusinessToken");
  const response=await fetch(API_BASE_URL+path,{...options,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{}),...(options.headers||{})}});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.message||data.error||"Η ενέργεια δεν ολοκληρώθηκε.");
  return data;
}

const KEYS = { bookings: "nelaBookings", clients: "nelaClients", settings: "nelaBusinessSettings" };
const initialSettings = { businessName: "NELA", businessType: "Beauty & wellness", timezone: "Europe/Athens", description: "Premium AI receptionist", services: [{ id: 1, name: "Κούρεμα", price: 20, duration: 30 }, { id: 2, name: "Balayage", price: 80, duration: 120 }, { id: 3, name: "Χτένισμα", price: 25, duration: 45 }], openingHours: { monday: "09:00-18:00", tuesday: "09:00-18:00", wednesday: "09:00-18:00", thursday: "09:00-20:00", friday: "09:00-20:00", saturday: "09:00-15:00", sunday: "Κλειστά" } };
const navItems = [{ id: "overview", label: "Επισκόπηση", icon: "◫" }, { id: "appointments", label: "Ραντεβού", icon: "▦" }, { id: "calendar", label: "Ημερολόγιο", icon: "▣" }, { id: "cancellations", label: "Ακυρώσεις", icon: "↶" }, { id: "clients", label: "Πελάτες", icon: "♙" }, { id: "analytics", label: "Αναλυτικά", icon: "⌁" }, { id: "services", label: "Υπηρεσίες", icon: "✦" }, { id: "staff", label: "Ομάδα", icon: "♧" }, { id: "subscription", label: "Συνδρομή", icon: "◇" }, { id: "settings", label: "Ρυθμίσεις", icon: "⚙" }];

function read(key, fallback) { try { const value = JSON.parse(localStorage.getItem(key) || "null"); return value ?? fallback; } catch { return fallback; } }
function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
function money(value) { return new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(Number(value) || 0); }
function dateLabel(value) { if (!value) return "—"; const date = new Date(value); return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat("el-GR", { day: "2-digit", month: "short", year: "numeric" }).format(date); }
function timeLabel(value) { if (!value) return "—"; const date = new Date(value); if (typeof value === "string" && /^\d{1,2}:\d{2}$/.test(value)) return value; return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat("el-GR", { hour: "2-digit", minute: "2-digit" }).format(date); }
function getBookingDate(b) { return b.date || b.datetime || b.start || b.appointmentDate || ""; }
function getName(b) { return b.name || [b.firstName, b.lastName].filter(Boolean).join(" ") || b.clientName || "Πελάτης"; }
function getStatus(b) { return String(b.status || (b.cancelled ? "cancelled" : "confirmed")).toLowerCase(); }
function statusText(status) { return ({ confirmed: "Επιβεβαιωμένο", booked: "Επιβεβαιωμένο", pending: "Σε αναμονή", cancelled: "Ακυρωμένο", canceled: "Ακυρωμένο", completed: "Ολοκληρωμένο", no_show: "Δεν εμφανίστηκε" })[status] || status; }
function isCancelled(b) { return ["cancelled", "canceled"].includes(getStatus(b)); }

export default function Admin() {
  const [page, setPage] = useState("overview");
  const [bookings, setBookings] = useState(() => read(KEYS.bookings, []));
  const [clients, setClients] = useState(() => read(KEYS.clients, []));
  const [settings, setSettings] = useState(() => ({ ...initialSettings, ...read(KEYS.settings, {}) }));
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState("");
  const [showServiceForm, setShowServiceForm] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [serviceForm, setServiceForm] = useState({ name: "", price: "", duration: "30" });
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [staff,setStaff]=useState([]);
  const [blocks,setBlocks]=useState([]);
  const [subscription,setSubscription]=useState(null);
  const [staffName,setStaffName]=useState("");
  const [staffEmail,setStaffEmail]=useState("");
  const [blockDate,setBlockDate]=useState(new Date().toISOString().slice(0,10));
  const [blockStartTime,setBlockStartTime]=useState("09:00");
  const [blockEndTime,setBlockEndTime]=useState("18:00");
  const [blockFullDay,setBlockFullDay]=useState(false);
  const [blockEmployee,setBlockEmployee]=useState("");
  const [loadingRemote,setLoadingRemote]=useState(true);

  const [supportOpen, setSupportOpen] = useState(false);
  const [supportInput, setSupportInput] = useState("");
  const [supportSending, setSupportSending] = useState(false);
  const [supportMessages, setSupportMessages] = useState([{ role: "assistant", text: "Γεια σου! Είμαι η NELA Support AI. Μπορώ να σε βοηθήσω με το dashboard, τις κρατήσεις, τις υπηρεσίες και τις ρυθμίσεις σου. Τι θα ήθελες να μάθεις;" }]);

  useEffect(() => {
    let cancelled=false;
    (async()=>{
      try{
        const [businessData,bookingData,blockData,staffData,subData]=await Promise.all([
          ownerApi("/api/businesses/me"),ownerApi("/api/owner/bookings"),ownerApi("/api/owner/availability-blocks"),ownerApi("/api/owner/staff"),ownerApi("/api/owner/subscription")
        ]);
        if(cancelled)return;
        const b=businessData.business||{};
        const services=Array.isArray(b.services)?b.services.map((s,i)=>typeof s==="string"?{id:i+1,name:s,price:0,duration:30,active:true}:{id:s.id??i+1,name:s.name||"Υπηρεσία",price:Number(s.price)||0,duration:Number(s.duration)||30,active:s.active!==false}):[];
        setSettings(s=>({...s,businessName:b.display_name||s.businessName,businessType:b.category||s.businessType,description:b.description||s.description,services:services.length?services:s.services,openingHours:b.opening_hours||s.openingHours}));
        const mapped=(bookingData.bookings||[]).map(x=>{
          const start=new Date(x.starts_at),service=services.find(s=>s.name===x.service_name);
          return {id:x.id,name:x.customer_name,phone:x.customer_phone||"",email:x.customer_email||"",service:x.service_name,employee:x.employee_name||"",
            date:start.toLocaleDateString("en-CA",{timeZone:"Europe/Athens"}),
            time:start.toLocaleTimeString("en-GB",{timeZone:"Europe/Athens",hour:"2-digit",minute:"2-digit"}),
            duration:Math.max(15,(new Date(x.ends_at)-start)/60000),price:service?.price||0,status:x.status,createdAt:x.created_at};
        });
        setBookings(mapped);const unique=new Map();
        mapped.forEach(x=>{const key=(x.email||x.phone||x.name).toLowerCase();if(!unique.has(key))unique.set(key,{id:key,name:x.name,email:x.email,phone:x.phone,visits:1,lastVisit:x.date});else unique.get(key).visits++;});
        setClients([...unique.values()]);setBlocks(blockData.blocks||[]);setStaff(staffData.staff||[]);setSubscription(subData);
      }catch(error){if(!cancelled)setToast("Σφάλμα φόρτωσης βάσης: "+error.message);}
      finally{if(!cancelled)setLoadingRemote(false);}
    })();
    return()=>{cancelled=true;};
  }, []);
  useEffect(() => { write(KEYS.bookings, bookings); }, [bookings]);
  useEffect(() => { write(KEYS.clients, clients); }, [clients]);
  useEffect(() => { write(KEYS.settings, settings); }, [settings]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(""), 2800); return () => clearTimeout(timer); }, [toast]);

  const activeBookings = bookings.filter((b) => !isCancelled(b));
  const todayKey = new Date().toISOString().slice(0, 10);
  const todayBookings = activeBookings.filter((b) => String(getBookingDate(b)).slice(0, 10) === todayKey);
  const upcomingBookings = activeBookings.filter((b) => { const d = new Date(getBookingDate(b)); return !Number.isNaN(d.getTime()) && d >= new Date(new Date().setHours(0, 0, 0, 0)); }).sort((a, b) => new Date(getBookingDate(a)) - new Date(getBookingDate(b)));
  const cancellations = bookings.filter(isCancelled);
  const revenue = activeBookings.reduce((sum, b) => sum + Number(b.price ?? b.servicePrice ?? settings.services?.find((s) => s.name === b.service)?.price ?? 0), 0);
  const filteredBookings = useMemo(() => bookings.filter((b) => [getName(b), b.phone, b.email, b.service, b.status].join(" ").toLowerCase().includes(search.toLowerCase())), [bookings, search]);

  async function updateBooking(id,patch){
    try{if(patch.status)await ownerApi("/api/owner/bookings/"+encodeURIComponent(id)+"/status",{method:"PATCH",body:JSON.stringify({status:patch.status})});
      setBookings(old=>old.map(x=>String(x.id)===String(id)?{...x,...patch,updatedAt:new Date().toISOString()}:x));setToast("Το ραντεβού ενημερώθηκε στη βάση δεδομένων.");
    }catch(error){setToast("Σφάλμα ενημέρωσης: "+error.message);}
  }
  function cancelBooking(b){updateBooking(b.id,{status:"cancelled",cancelled:true,cancelledAt:new Date().toISOString()});}
  function deleteBooking(b){if(!window.confirm("Να ακυρωθεί το ραντεβού του/της "+getName(b)+";"))return;cancelBooking(b);}
  function logout(){localStorage.removeItem("nelaBusinessUser");localStorage.removeItem("nelaBusinessToken");window.location.replace("/");}
  async function saveService(e){
    e.preventDefault();const name=serviceForm.name.trim(),price=Number(serviceForm.price),duration=Number(serviceForm.duration);
    if(!name||!Number.isFinite(price)||price<0||!Number.isFinite(duration)||duration<5){setToast("Έλεγξε όνομα, τιμή και διάρκεια.");return;}
    const list=[...(settings.services||[])];
    if(editingService!==null){const i=list.findIndex(x=>String(x.id)===String(editingService));if(i>=0)list[i]={...list[i],name,price,duration};}else list.push({id:Date.now(),name,price,duration});
    try{await ownerApi("/api/owner/business",{method:"PUT",body:JSON.stringify({businessName:settings.businessName,description:settings.description,services:list,openingHours:settings.openingHours})});
      setSettings(s=>({...s,services:list}));setServiceForm({name:"",price:"",duration:"30"});setEditingService(null);setShowServiceForm(false);setToast("Η υπηρεσία αποθηκεύτηκε στη βάση.");
    }catch(error){setToast("Δεν αποθηκεύτηκε: "+error.message);}
  }
  async function addStaff(e){e.preventDefault();if(!staffName.trim())return;try{const d=await ownerApi("/api/owner/staff",{method:"POST",body:JSON.stringify({fullName:staffName.trim(),email:staffEmail.trim()})});setStaff(old=>[...old,d.staff]);setStaffName("");setStaffEmail("");setToast("Ο υπάλληλος προστέθηκε.");}catch(error){setToast(error.message);}}
  async function removeStaff(id){try{await ownerApi("/api/owner/staff/"+id,{method:"DELETE"});setStaff(old=>old.filter(x=>String(x.id)!==String(id)));}catch(error){setToast(error.message);}}
  async function addBlock(e){
    e.preventDefault();
    const start=new Date(blockDate+"T"+(blockFullDay?"00:00":blockStartTime)+":00");
    const end=blockFullDay?new Date(new Date(blockDate+"T00:00:00").getTime()+24*60*60*1000):new Date(blockDate+"T"+blockEndTime+":00");
    if(end<=start){setToast("Η λήξη πρέπει να είναι μετά την έναρξη.");return;}
    const overlapping=activeBookings.filter(booking=>{
      if(blockEmployee && booking.employee && booking.employee!==blockEmployee)return false;
      const bookingStart=new Date(String(booking.date||"")+"T"+String(booking.time||"00:00")+":00");
      const bookingEnd=new Date(bookingStart.getTime()+(Number(booking.duration)||30)*60000);
      return !Number.isNaN(bookingStart.getTime())&&bookingStart<end&&bookingEnd>start;
    });
    if(overlapping.length&&!window.confirm(`Υπάρχουν ήδη ${overlapping.length} ραντεβού σε αυτό το διάστημα. Ο αποκλεισμός δεν θα ακυρώσει τις υπάρχουσες κρατήσεις. Θέλεις να συνεχίσεις;`))return;
    try{
      const d=await ownerApi("/api/owner/availability-blocks",{method:"POST",body:JSON.stringify({startsAt:start.toISOString(),endsAt:end.toISOString(),employeeName:blockEmployee,reason:blockFullDay?"Κλειστή ημέρα από την επιχείρηση":"Αποκλεισμός ωρών από το ημερολόγιο"})});
      setBlocks(old=>[...old,d.block]);setToast(blockFullDay?"Η ημέρα αποκλείστηκε για νέες κρατήσεις.":"Οι ώρες αποκλείστηκαν για νέες κρατήσεις.");
    }catch(error){setToast("Δεν έγινε ο αποκλεισμός: "+error.message);}
  }
  async function removeBlock(id){try{await ownerApi("/api/owner/availability-blocks/"+id,{method:"DELETE"});setBlocks(old=>old.filter(x=>String(x.id)!==String(id)));}catch(error){setToast(error.message);}}
  function editService(service) { setEditingService(service.id); setServiceForm({ name: service.name, price: String(service.price ?? 0), duration: String(service.duration ?? 30) }); setShowServiceForm(true); }
  async function toggleService(id) {
    const list=(settings.services||[]).map(item=>String(item.id)===String(id)?{...item,active:item.active===false}:item);
    try {
      await ownerApi("/api/owner/business",{method:"PUT",body:JSON.stringify({businessName:settings.businessName,description:settings.description,services:list,openingHours:settings.openingHours})});
      setSettings(s=>({...s,services:list}));
      setToast(list.find(item=>String(item.id)===String(id))?.active===false?"Η υπηρεσία απενεργοποιήθηκε.":"Η υπηρεσία ενεργοποιήθηκε.");
    } catch(error) { setToast("Δεν άλλαξε η κατάσταση: "+error.message); }
  }

  async function deleteService(id) {
    const service=settings.services.find(s=>String(s.id)===String(id));
    if(!window.confirm(`Να διαγραφεί η υπηρεσία «${service?.name||""}»;`))return;
    const list=settings.services.filter(item=>String(item.id)!==String(id));
    try{
      await ownerApi("/api/owner/business",{method:"PUT",body:JSON.stringify({businessName:settings.businessName,description:settings.description,services:list,openingHours:settings.openingHours})});
      setSettings(s=>({...s,services:list}));setToast("Η υπηρεσία διαγράφηκε από τη βάση δεδομένων.");
    }catch(error){setToast("Δεν διαγράφηκε: "+error.message);}
  }
  function exportBookings() { const rows = [["Όνομα", "Τηλέφωνο", "Υπηρεσία", "Ημερομηνία", "Ώρα", "Κατάσταση", "Τιμή"], ...bookings.map((b) => [getName(b), b.phone || "", b.service || "", dateLabel(getBookingDate(b)), timeLabel(b.time || getBookingDate(b)), statusText(getStatus(b)), Number(b.price ?? b.servicePrice ?? 0)])]; const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n"); const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `nela-bookings-${todayKey}.csv`; a.click(); URL.revokeObjectURL(url); }

  return <div className="admin-app">
    <aside className="admin-sidebar">
      <div className="admin-brand"><div className="brand-symbol"><img src={NELA_MARK_DATA} alt="NELA" /></div><div><strong>NELA</strong><small>BUSINESS STUDIO</small></div></div>
      <div className="workspace-label">WORKSPACE</div>
      <button className="workspace-switch" type="button"><span className="workspace-avatar">{(settings.businessName || "N").slice(0, 1).toUpperCase()}</span><span className="workspace-text"><b>{settings.businessName || "NELA"}</b><small>Business workspace</small></span><span className="switch-caret">⌄</span></button>
      <nav className="admin-nav" aria-label="Κεντρική πλοήγηση">{navItems.map((item) => <button key={item.id} className={`nav-item ${page === item.id ? "active" : ""}`} type="button" onClick={() => setPage(item.id)}><span className="nav-icon">{item.icon}</span><span>{item.label}</span>{item.id === "appointments" && activeBookings.length > 0 && <small className="nav-count">{activeBookings.length}</small>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="plan-card"><div className="plan-spark">✦</div><b>Η NELA δουλεύει για σένα</b><p>Οργάνωσε τις κρατήσεις σου από ένα σημείο.</p><span className="plan-status"><i /> WORKSPACE ACTIVE</span></div><button className="nav-item logout-button" type="button" onClick={logout}><span className="nav-icon">↪</span><span>Αποσύνδεση</span></button><div className="sidebar-version">NELA STUDIO · LOCAL WORKSPACE</div></div>
    </aside>
    <main className="admin-main">
      <header className="admin-topbar"><div className="breadcrumbs"><span>Workspace</span><span>/</span><b>{navItems.find((n) => n.id === page)?.label || "Επισκόπηση"}</b></div><div className="topbar-right"><span className="system-status"><i /> Όλα έτοιμα</span><button className="icon-button" title="Ανανέωση δεδομένων" onClick={() => { setBookings(read(KEYS.bookings, [])); setClients(read(KEYS.clients, [])); setSettings({ ...initialSettings, ...read(KEYS.settings, {}) }); setToast("Τα δεδομένα ανανεώθηκαν."); }}>↻</button><div className="profile-chip"><span className="profile-avatar"><img src={NELA_MARK_DATA} alt="NELA" /></span><span><b>Business Admin</b><small>Owner access</small></span></div></div></header>
      <div className="admin-content">
        {toast && <div className="admin-toast" role="status">✦ {toast}</div>}
        {page === "overview" && <>
          <div className="page-heading"><div><div className="admin-eyebrow">BUSINESS OVERVIEW</div><h1>Καλησπέρα, <em>{settings.businessName || "NELA"}</em></h1><p>Μια καθαρή εικόνα της επιχείρησής σου, με μια ματιά.</p></div><div className="heading-actions"><button className="admin-btn secondary" onClick={exportBookings}>↓ Εξαγωγή CSV</button><button className="admin-btn primary" onClick={() => setPage("appointments")}>Προβολή ραντεβού <span>→</span></button></div></div>
          <div className="metric-grid"><Metric label="ΣΥΝΟΛΙΚΑ ΡΑΝΤΕΒΟΥ" value={bookings.length} icon="▦" detail={`${activeBookings.length} ενεργά`} /><Metric label="ΣΗΜΕΡΙΝΑ ΡΑΝΤΕΒΟΥ" value={todayBookings.length} icon="◷" detail={todayKey === new Date().toISOString().slice(0, 10) ? "Για σήμερα" : ""} /><Metric label="ΠΕΛΑΤΕΣ" value={clients.length} icon="♙" detail="Αποθηκευμένοι πελάτες" /><Metric label="ΕΚΤΙΜΩΜΕΝΑ ΕΣΟΔΑ" value={money(revenue)} icon="€" detail="Από τα καταχωρημένα ραντεβού" /></div>
          <RevenueChart bookings={activeBookings} />
          <div className="dashboard-grid"><section className="panel appointments-panel"><div className="panel-heading"><div><h2>Επόμενα ραντεβού</h2><p>Οι προσεχείς κρατήσεις σου.</p></div><button className="text-action" onClick={() => setPage("appointments")}>Όλα τα ραντεβού →</button></div>{upcomingBookings.length ? <div className="table-wrap"><table><thead><tr><th>ΠΕΛΑΤΗΣ</th><th>ΥΠΗΡΕΣΙΑ</th><th>ΗΜΕΡΟΜΗΝΙΑ</th><th>ΚΑΤΑΣΤΑΣΗ</th><th /></tr></thead><tbody>{upcomingBookings.slice(0, 6).map((b, i) => <tr key={b.id ?? i}><td><div className="customer-cell"><span className="customer-avatar">{getName(b).slice(0, 1).toUpperCase()}</span><span><b>{getName(b)}</b><small>{b.phone || b.email || "Πελάτης NELA"}</small></span></div></td><td>{b.service || "—"}</td><td><b>{dateLabel(getBookingDate(b))}</b><small className="cell-sub">{timeLabel(b.time || getBookingDate(b))}</small></td><td><Status status={getStatus(b)} /></td><td><button className="row-more" title="Ακύρωση" onClick={() => cancelBooking(b)}>⋯</button></td></tr>)}</tbody></table></div> : <Empty icon="▦" title="Δεν υπάρχουν επερχόμενα ραντεβού" text="Οι νέες κρατήσεις θα εμφανιστούν εδώ αυτόματα." action="Προβολή ραντεβού" onClick={() => setPage("appointments")} />}</section>
          <section className="panel side-panel"><div className="panel-heading"><div><h2>Γρήγορη εικόνα</h2><p>Η κατάσταση του workspace.</p></div><span className="live-tag"><i /> LIVE</span></div><div className="health-row"><span className="health-icon">✦</span><div><b>AI Receptionist</b><small>Διαχείριση συνομιλιών</small></div><span className="health-pill">Έτοιμο</span></div><div className="health-row"><span className="health-icon">▦</span><div><b>Υπηρεσίες</b><small>{(settings.services || []).length} ενεργές υπηρεσίες</small></div><button className="mini-link" onClick={() => setPage("services")}>Ρύθμιση</button></div><div className="health-row"><span className="health-icon">◷</span><div><b>Ωράριο λειτουργίας</b><small>Δες τις ώρες της επιχείρησης</small></div><button className="mini-link" onClick={() => setPage("settings")}>Άνοιγμα</button></div><div className="tip-card"><span>✧ NELA TIP</span><p>Κράτα τις υπηρεσίες και το ωράριο ενημερωμένα, ώστε οι απαντήσεις προς τους πελάτες να είναι πιο ακριβείς.</p><button onClick={() => setPage("settings")}>Ενημέρωση επιχείρησης →</button></div></section></div>
        </>}
        {page === "appointments" && <PageTitle kicker="BOOKING MANAGEMENT" title="Ραντεβού" description="Δες, αναζήτησε και διαχειρίσου τις κρατήσεις σου." action={<button className="admin-btn secondary" onClick={exportBookings}>↓ Εξαγωγή CSV</button>}><section className="panel"><div className="panel-heading"><div><h2>Όλες οι κρατήσεις</h2><p>{filteredBookings.length} καταχωρήσεις</p></div><input className="search-input" placeholder="Αναζήτηση πελάτη, υπηρεσίας…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>{filteredBookings.length ? <div className="table-wrap"><table><thead><tr><th>ΠΕΛΑΤΗΣ</th><th>ΥΠΗΡΕΣΙΑ</th><th>ΗΜΕΡΟΜΗΝΙΑ / ΩΡΑ</th><th>ΤΙΜΗ</th><th>ΚΑΤΑΣΤΑΣΗ</th><th>ΕΝΕΡΓΕΙΕΣ</th></tr></thead><tbody>{filteredBookings.map((b, i) => <tr key={b.id ?? i}><td><div className="customer-cell"><span className="customer-avatar">{getName(b).slice(0, 1).toUpperCase()}</span><span><b>{getName(b)}</b><small>{b.phone || b.email || "—"}</small></span></div></td><td>{b.service || "—"}</td><td><b>{dateLabel(getBookingDate(b))}</b><small className="cell-sub">{timeLabel(b.time || getBookingDate(b))}</small></td><td>{money(b.price ?? b.servicePrice ?? settings.services?.find((s) => s.name === b.service)?.price)}</td><td><Status status={getStatus(b)} /></td><td><div className="row-actions">{!isCancelled(b) && <button className="tiny-action" onClick={() => cancelBooking(b)}>Ακύρωση</button>}<button className="tiny-action danger" onClick={() => deleteBooking(b)}>Διαγραφή</button></div></td></tr>)}</tbody></table></div> : <Empty icon="⌕" title="Δεν βρέθηκαν ραντεβού" text="Δοκίμασε διαφορετική αναζήτηση ή περίμενε την πρώτη κράτηση." />}</section></PageTitle>}
        {page === "calendar" && <PageTitle kicker="SCHEDULE" title="Ημερολόγιο" description="Προβολή κρατήσεων και διαχείριση διαθεσιμότητας από τη βάση δεδομένων.">
          <section className="panel calendar-panel">
            <div className="calendar-toolbar"><label>Επίλεξε ημέρα <input type="date" value={selectedDate} onChange={(e)=>setSelectedDate(e.target.value)} /></label><span>{bookings.filter(b=>!isCancelled(b)&&String(getBookingDate(b)).slice(0,10)===selectedDate).length} ραντεβού</span></div>
            {bookings.filter(b=>!isCancelled(b)&&String(getBookingDate(b)).slice(0,10)===selectedDate).sort((x,y)=>String(x.time||"").localeCompare(String(y.time||""))).map((b,i)=><div className="calendar-event" key={b.id??i}><div className="event-time">{timeLabel(b.time||getBookingDate(b))}</div><div className="event-marker"/><div className="event-info"><b>{b.service||"Ραντεβού"}</b><span>{getName(b)} · {b.phone||"Χωρίς τηλέφωνο"}</span></div><Status status={getStatus(b)}/><button className="tiny-action" onClick={()=>setPage("appointments")}>Λεπτομέρειες</button></div>)}
            {blocks.filter(block=>new Date(block.starts_at).toLocaleDateString("en-CA",{timeZone:"Europe/Athens"})===selectedDate).map(block=><div className="calendar-event" key={"block-"+block.id}><div className="event-time">{timeLabel(block.starts_at)} – {timeLabel(block.ends_at)}</div><div className="event-marker"/><div className="event-info"><b>Μη διαθέσιμο · {block.reason||"Αποκλεισμός"}</b><span>{block.employee_name||"Όλη η επιχείρηση"}</span></div><span className="status-pill cancelled">Κλειστό</span><button className="tiny-action danger" onClick={()=>removeBlock(block.id)}>Άρση</button></div>)}
            {!bookings.some(b=>!isCancelled(b)&&String(getBookingDate(b)).slice(0,10)===selectedDate)&&!blocks.some(block=>new Date(block.starts_at).toLocaleDateString("en-CA",{timeZone:"Europe/Athens"})===selectedDate)&&<Empty icon="▣" title="Ελεύθερη ημέρα" text="Δεν υπάρχουν ραντεβού ή αποκλεισμένα διαστήματα για αυτή την ημερομηνία."/>}
          </section>
          <section className="panel" style={{marginTop:18}}>
            <div className="panel-heading"><div><h2>Αποκλεισμός διαθεσιμότητας</h2><p>Κλείσε ολόκληρη ημέρα, συγκεκριμένες ώρες ή μόνο έναν υπάλληλο.</p></div></div>
            <form className="service-form" onSubmit={addBlock}>
              <label>Ημερομηνία<input type="date" required value={blockDate} onChange={e=>setBlockDate(e.target.value)}/></label>
              <label style={{display:"flex",alignItems:"center",gap:10}}><input type="checkbox" checked={blockFullDay} onChange={e=>setBlockFullDay(e.target.checked)}/> Κλείσιμο ολόκληρης ημέρας</label>
              {!blockFullDay&&<><label>Από<input type="time" required value={blockStartTime} onChange={e=>setBlockStartTime(e.target.value)}/></label><label>Έως<input type="time" required value={blockEndTime} onChange={e=>setBlockEndTime(e.target.value)}/></label></>}
              <label>Υπάλληλος<select value={blockEmployee} onChange={e=>setBlockEmployee(e.target.value)}><option value="">Όλη η επιχείρηση</option>{staff.filter(x=>x.active).map(x=><option key={x.id} value={x.full_name}>{x.full_name}</option>)}</select></label>
              <button className="admin-btn primary" type="submit">{blockFullDay?"Κλείσιμο ημέρας":"Αποκλεισμός ωρών"}</button>
            </form>
            <div className="table-wrap"><table><thead><tr><th>ΗΜΕΡΟΜΗΝΙΑ</th><th>ΩΡΕΣ</th><th>ΥΠΑΛΛΗΛΟΣ</th><th/></tr></thead><tbody>
              {blocks.map(block=><tr key={block.id}><td>{dateLabel(block.starts_at)}</td><td>{timeLabel(block.starts_at)} – {timeLabel(block.ends_at)}</td><td>{block.employee_name||"Όλη η επιχείρηση"}</td><td><button className="tiny-action danger" onClick={()=>removeBlock(block.id)}>Άρση</button></td></tr>)}
              {!blocks.length&&<tr><td colSpan="4">Δεν υπάρχουν αποκλεισμένα διαστήματα.</td></tr>}
            </tbody></table></div>
          </section>
        </PageTitle>}
        {page === "cancellations" && <PageTitle kicker="CANCELLATIONS" title="Ακυρώσεις" description="Ιστορικό ακυρωμένων ραντεβού."><section className="panel">{cancellations.length ? <div className="table-wrap"><table><thead><tr><th>ΠΕΛΑΤΗΣ</th><th>ΥΠΗΡΕΣΙΑ</th><th>ΗΜΕΡΟΜΗΝΙΑ</th><th>ΚΑΤΑΣΤΑΣΗ</th><th /></tr></thead><tbody>{cancellations.map((b, i) => <tr key={b.id ?? i}><td><b>{getName(b)}</b><small className="cell-sub">{b.phone || "—"}</small></td><td>{b.service || "—"}</td><td>{dateLabel(getBookingDate(b))}</td><td><Status status={getStatus(b)} /></td><td><button className="tiny-action" onClick={() => updateBooking(b.id, { status: "confirmed", cancelled: false, cancelledAt: null })}>Επαναφορά</button></td></tr>)}</tbody></table></div> : <Empty icon="↶" title="Καμία ακύρωση" text="Οι ακυρωμένες κρατήσεις θα εμφανιστούν σε αυτή τη σελίδα." />}</section></PageTitle>}
        {page === "clients" && <PageTitle kicker="CUSTOMER RELATIONSHIPS" title="Πελάτες" description="Πελάτες που έχουν πραγματοποιήσει κρατήσεις στην επιχείρησή σου."><section className="panel"><div className="panel-heading"><div><h2>Πελατολόγιο</h2><p>{clients.length} αποθηκευμένοι πελάτες</p></div><input className="search-input" placeholder="Αναζήτηση πελάτη…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>{clients.filter((c) => [c.firstName, c.lastName, c.name, c.email, c.phone].join(" ").toLowerCase().includes(search.toLowerCase())).length ? <div className="table-wrap"><table><thead><tr><th>ΠΕΛΑΤΗΣ</th><th>ΕΠΙΚΟΙΝΩΝΙΑ</th><th>ΕΠΙΣΚΕΨΕΙΣ</th><th>ΤΕΛΕΥΤΑΙΑ ΕΠΙΣΚΕΨΗ</th></tr></thead><tbody>{clients.filter((c) => [c.firstName, c.lastName, c.name, c.email, c.phone].join(" ").toLowerCase().includes(search.toLowerCase())).map((c, i) => <tr key={c.id ?? i}><td><div className="customer-cell"><span className="customer-avatar">{String(c.firstName || c.name || "Π").slice(0, 1).toUpperCase()}</span><span><b>{[c.firstName, c.lastName].filter(Boolean).join(" ") || c.name || "Πελάτης"}</b><small>Μέλος από {dateLabel(c.createdAt || c.firstVisit)}</small></span></div></td><td>{c.email || "—"}<small className="cell-sub">{c.phone || "—"}</small></td><td>{c.visits ?? c.appointments?.length ?? c.bookingHistory?.length ?? 0}</td><td>{dateLabel(c.lastVisit || c.updatedAt)}</td></tr>)}</tbody></table></div> : <Empty icon="♙" title="Δεν υπάρχουν πελάτες ακόμη" text="Οι πελάτες θα προστεθούν καθώς χρησιμοποιούν τη NELA." />}</section></PageTitle>}
        {page === "analytics" && <PageTitle kicker="BUSINESS INTELLIGENCE" title="Αναλυτικά" description="Βασικά στοιχεία από τις κρατήσεις που είναι αποθηκευμένες σε αυτή τη συσκευή."><div className="metric-grid"><Metric label="ΚΡΑΤΗΣΕΙΣ" value={bookings.length} icon="▦" detail="Συνολικά" /><Metric label="ΕΝΕΡΓΕΣ" value={activeBookings.length} icon="✓" detail="Εκτός ακυρώσεων" /><Metric label="ΑΚΥΡΩΣΕΙΣ" value={cancellations.length} icon="↶" detail="Ιστορικό ακυρώσεων" /><Metric label="ΕΚΤΙΜΩΜΕΝΑ ΕΣΟΔΑ" value={money(revenue)} icon="€" detail="Με βάση τις καταχωρημένες τιμές" /></div><section className="panel analytics-panel"><div className="panel-heading"><div><h2>Δημοφιλείς υπηρεσίες</h2><p>Κατανομή υπηρεσιών βάσει καταχωρημένων κρατήσεων.</p></div></div>{(settings.services || []).map((s) => { const count = activeBookings.filter((b) => b.service === s.name).length; const max = Math.max(1, ...settings.services.map((item) => activeBookings.filter((b) => b.service === item.name).length)); return <div className="service-stat" key={s.id}><div><b>{s.name}</b><span>{count} κρατήσεις</span></div><div className="bar-track"><div className="bar-fill" style={{ width: `${count / max * 100}%` }} /></div><strong>{count}</strong></div>; })}{!(settings.services || []).length && <Empty title="Δεν υπάρχουν υπηρεσίες" text="Πρόσθεσε υπηρεσίες για να δεις αναλυτικά στοιχεία." />}</section></PageTitle>}
        {page === "services" && <PageTitle kicker="SERVICE CATALOG" title="Υπηρεσίες" description="Οργάνωσε το μενού υπηρεσιών, τις τιμές και τις διάρκειες."><section className="panel"><div className="panel-heading"><div><h2>Κατάλογος υπηρεσιών</h2><p>{(settings.services || []).length} υπηρεσίες</p></div><button className="admin-btn primary" onClick={() => { setEditingService(null); setServiceForm({ name: "", price: "", duration: "30" }); setShowServiceForm((v) => !v); }}>{showServiceForm ? "Κλείσιμο" : "+ Νέα υπηρεσία"}</button></div>{showServiceForm && <form className="service-form" onSubmit={saveService}><label>Όνομα υπηρεσίας<input required value={serviceForm.name} onChange={(e) => setServiceForm((f) => ({ ...f, name: e.target.value }))} placeholder="π.χ. Κούρεμα" /></label><label>Τιμή (€)<input required type="number" min="0" step="0.5" value={serviceForm.price} onChange={(e) => setServiceForm((f) => ({ ...f, price: e.target.value }))} placeholder="20" /></label><label>Διάρκεια (λεπτά)<input required type="number" min="5" step="5" value={serviceForm.duration} onChange={(e) => setServiceForm((f) => ({ ...f, duration: e.target.value }))} /></label><button className="admin-btn primary" type="submit">Αποθήκευση</button></form>}{(settings.services || []).length ? <div className="service-grid">{settings.services.map((s) => <article className="service-card" key={s.id}><div className="service-card-icon">✦</div><div className="service-card-title"><h3>{s.name}</h3><span>{s.duration} λεπτά</span></div><div className="service-card-price">{money(s.price)}</div><div className="service-card-actions"><span>{s.active===false?"Ανενεργή":"Ενεργή"}</span><button className="tiny-action" onClick={() => toggleService(s.id)}>{s.active===false?"Ενεργοποίηση":"Απενεργοποίηση"}</button><button className="tiny-action" onClick={() => editService(s)}>Επεξεργασία</button><button className="tiny-action danger" onClick={() => deleteService(s.id)}>Διαγραφή</button></div></article>)}</div> : <Empty title="Δεν έχουν προστεθεί υπηρεσίες" text="Πρόσθεσε την πρώτη υπηρεσία σου." />}</section></PageTitle>}
        {page === "staff" && <PageTitle kicker="TEAM MANAGEMENT" title="Ομάδα" description="Διαχείριση υπαλλήλων που μπορούν να εξυπηρετούν ραντεβού.">
          <section className="panel">
            <div className="panel-heading"><div><h2>Προσθήκη υπαλλήλου</h2><p>Το όριο προσωπικού ελέγχεται από το ενεργό πακέτο.</p></div></div>
            <form className="service-form" onSubmit={addStaff}>
              <label>Ονοματεπώνυμο<input required value={staffName} onChange={e=>setStaffName(e.target.value)} placeholder="Όνομα υπαλλήλου"/></label>
              <label>Email<input type="email" value={staffEmail} onChange={e=>setStaffEmail(e.target.value)} placeholder="employee@example.com"/></label>
              <button className="admin-btn primary" type="submit">+ Προσθήκη</button>
            </form>
            <div className="table-wrap"><table><thead><tr><th>ΟΝΟΜΑ</th><th>EMAIL</th><th>ΚΑΤΑΣΤΑΣΗ</th><th/></tr></thead><tbody>
              {staff.map(person=><tr key={person.id}><td><b>{person.full_name}</b></td><td>{person.email||"—"}</td><td>{person.active?"Ενεργός":"Ανενεργός"}</td><td><button className="tiny-action danger" onClick={()=>removeStaff(person.id)}>Διαγραφή</button></td></tr>)}
              {!staff.length&&<tr><td colSpan="4">Δεν έχει προστεθεί προσωπικό.</td></tr>}
            </tbody></table></div>
          </section>
        </PageTitle>}
        {page === "subscription" && <PageTitle kicker="PLAN & USAGE" title="Συνδρομή" description="Η κατάσταση του πακέτου και η χρήση του workspace.">
          <section className="panel">
            {subscription?.subscription ? <>
              <div className="panel-heading"><div><h2>{subscription.subscription.name} · {subscription.subscription.status}</h2><p>Δοκιμαστική περίοδος έως {dateLabel(subscription.subscription.trial_ends_at)}</p></div><span className="live-tag"><i/> {subscription.subscription.status}</span></div>
              <div className="metric-grid">
                <Metric label="ΚΡΑΤΗΣΕΙΣ / ΜΗΝΑ" value={subscription.usage?.booking||0} icon="▦" detail={"Όριο "+(subscription.subscription.limits?.monthlyBookings??"—")}/>
                <Metric label="AI ΜΗΝΥΜΑΤΑ / ΜΗΝΑ" value={subscription.usage?.ai_message||0} icon="✦" detail={"Όριο "+(subscription.subscription.limits?.monthlyAiMessages??"—")}/>
                <Metric label="ΥΠΑΛΛΗΛΟΙ" value={staff.filter(x=>x.active).length} icon="♧" detail={"Όριο "+(subscription.subscription.limits?.employees??"—")}/>
              </div>
              <p className="muted">Οι πληρωμές δεν είναι ενεργοποιημένες. Η διαχείριση πακέτων και χρεώσεων θα συνδεθεί σε επόμενο στάδιο.</p>
            </>:<Empty title="Δεν βρέθηκε συνδρομή" text="Επικοινώνησε με την υποστήριξη NELA."/>}
          </section>
        </PageTitle>}
        {page === "settings" && <PageTitle kicker="WORKSPACE CONFIGURATION" title="Ρυθμίσεις επιχείρησης" description="Οι αλλαγές συγχρονίζονται με την ασφαλή βάση δεδομένων της NELA."><form className="panel settings-form" onSubmit={async (e) => { e.preventDefault(); try { await ownerApi("/api/owner/business",{method:"PUT",body:JSON.stringify({businessName:settings.businessName,description:settings.description,services:settings.services,openingHours:settings.openingHours})}); write(KEYS.settings,settings); setToast("Οι ρυθμίσεις αποθηκεύτηκαν στη βάση."); } catch(error) { setToast("Δεν αποθηκεύτηκαν: "+error.message); } }}><div className="panel-heading"><div><h2>Βασικά στοιχεία</h2><p>Πληροφορίες που περιγράφουν την επιχείρησή σου.</p></div><span className="saved-label">● Αποθήκευση στη βάση</span></div><label>Όνομα επιχείρησης<input value={settings.businessName || ""} onChange={(e) => setSettings((s) => ({ ...s, businessName: e.target.value }))} /></label><label>Κατηγορία επιχείρησης<input value={settings.businessType || ""} onChange={(e) => setSettings((s) => ({ ...s, businessType: e.target.value }))} /></label><label>Σύντομη περιγραφή<textarea rows="3" value={settings.description || ""} onChange={(e) => setSettings((s) => ({ ...s, description: e.target.value }))} /></label><div className="settings-divider" /><div className="panel-heading"><div><h2>Ωράριο λειτουργίας</h2><p>Χρησιμοποίησε μορφή 09:00-18:00 ή «Κλειστά».</p></div></div><div className="hours-grid">{[["monday","Δευτέρα"],["tuesday","Τρίτη"],["wednesday","Τετάρτη"],["thursday","Πέμπτη"],["friday","Παρασκευή"],["saturday","Σάββατο"],["sunday","Κυριακή"]].map(([key,label]) => <label key={key}>{label}<input value={settings.openingHours?.[key] || ""} onChange={(e) => setSettings((s) => ({ ...s, openingHours: { ...(s.openingHours || {}), [key]: e.target.value } }))} /></label>)}</div><div className="settings-footer"><span>Οι ρυθμίσεις αποθηκεύονται στον ασφαλή χώρο της επιχείρησής σου και συγχρονίζονται μεταξύ συσκευών.</span><button className="admin-btn primary" type="submit">Αποθήκευση ρυθμίσεων</button></div></form><div className="notice-card"><b>Σημαντικό για τη λειτουργία της NELA</b><p>Οι κρατήσεις, οι υπηρεσίες, το ωράριο, οι αποκλεισμοί και οι υπάλληλοι συγχρονίζονται με το backend και ελέγχονται με δικαιώματα ιδιοκτήτη.</p></div></PageTitle>}
      </div>
      <div className="support-widget">
        {supportOpen && <section className="support-panel" aria-label="NELA AI Support">
          <div className="support-header"><div className="support-agent"><span className="support-agent-avatar">✦</span><span><b>NELA Support</b><small><i /> AI assistant · Online</small></span></div><button className="support-close" onClick={() => setSupportOpen(false)} aria-label="Κλείσιμο">×</button></div>
          <div className="support-intro">Πες μου τι χρειάζεσαι και θα προσπαθήσω να σε καθοδηγήσω.</div>
          <div className="support-messages">{supportMessages.map((m,i)=><div key={i} className={`support-message ${m.role}`}>{m.text}</div>)}{supportSending && <div className="support-message assistant support-typing">Η NELA γράφει…</div>}</div>
          <form className="support-form" onSubmit={async (e)=>{e.preventDefault();const message=supportInput.trim();if(!message||supportSending)return;const history=[...supportMessages,{role:"user",text:message}];setSupportMessages(history);setSupportInput("");setSupportSending(true);try{const response=await fetch(SUPPORT_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message,history:history.slice(-12).map(x=>({role:x.role,content:x.text}))})});const data=await response.json();if(!response.ok)throw new Error(data.answer||"Η υπηρεσία υποστήριξης δεν είναι διαθέσιμη.");setSupportMessages(old=>[...old,{role:"assistant",text:data.answer||"Πώς αλλιώς μπορώ να βοηθήσω;"}]);}catch(err){setSupportMessages(old=>[...old,{role:"assistant",text:err.message||"Δεν ήταν δυνατή η σύνδεση. Δοκίμασε ξανά σε λίγο."}]);}finally{setSupportSending(false);}}}>
            <input value={supportInput} onChange={e=>setSupportInput(e.target.value)} placeholder="Γράψε το μήνυμά σου…" aria-label="Μήνυμα προς NELA Support" disabled={supportSending}/><button type="submit" disabled={!supportInput.trim()||supportSending} aria-label="Αποστολή">↑</button>
          </form>
          <div className="support-disclaimer">NELA AI Support · Μην κοινοποιείς κωδικούς ή στοιχεία πληρωμής.</div>
        </section>}
        <button className={`support-launcher ${supportOpen?"is-open":""}`} onClick={()=>setSupportOpen(v=>!v)} aria-label={supportOpen?"Κλείσιμο υποστήριξης":"Άνοιγμα AI υποστήριξης"}><span className="support-person">♙</span><span className="support-launcher-label">{supportOpen?"Κλείσιμο":"AI Support"}</span></button>
      </div>
      <footer className="admin-footer"><span>© {new Date().getFullYear()} NELA BUSINESS STUDIO</span><span>BUILT FOR BETTER SERVICE <i>✦</i></span></footer>
    </main>
  </div>;
}

function Metric({ label, value, icon, detail }) { return <article className="metric-card"><div className="metric-top"><span>{label}</span><i>{icon}</i></div><strong>{value}</strong><div className="metric-detail"><span className="metric-detail-dot" />{detail}</div></article>; }
function Status({ status }) { const s = String(status || "confirmed").toLowerCase(); return <span className={`status-pill status-${s.replace(/[^a-z_]/g, "")}`}><i />{statusText(s)}</span>; }
function Empty({ icon = "✦", title, text, action, onClick }) { return <div className="empty-state"><div className="empty-icon">{icon}</div><b>{title}</b><p>{text}</p>{action && <button className="text-action" onClick={onClick}>{action} →</button>}</div>; }
function PageTitle({ kicker, title, description, action, children }) { return <><div className="page-heading"><div><div className="admin-eyebrow">{kicker}</div><h1>{title}</h1><p>{description}</p></div>{action && <div className="heading-actions">{action}</div>}</div>{children}</>; }


function RevenueChart({ bookings }) {
  const [range, setRange] = useState("month");
  const now = new Date();
  const start = new Date(now);
  if (range === "day") start.setHours(0,0,0,0);
  else if (range === "week") start.setDate(now.getDate()-6);
  else if (range === "month") start.setDate(1);
  else { start.setMonth(0,1); }
  const end = new Date(now); end.setHours(23,59,59,999);
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  const parseDate = (value) => {
    if (!value) return null;
    const raw=String(value).slice(0,10);
    if (/^\\d{4}-\\d{2}-\\d{2}$/.test(raw)) { const [y,m,d]=raw.split("-").map(Number); return new Date(y,m-1,d); }
    const parsed=new Date(value); return Number.isNaN(parsed.getTime())?null:new Date(parsed.getFullYear(),parsed.getMonth(),parsed.getDate());
  };
  const points=[];
  if(range==="year"){
    for(let m=0;m<=now.getMonth();m++){const d=new Date(now.getFullYear(),m,1);points.push({key:`${d.getFullYear()}-${String(m+1).padStart(2,"0")}`,label:new Intl.DateTimeFormat("el-GR",{month:"short"}).format(d),amount:0,count:0});}
  } else {
    const days=range==="day"?1:range==="week"?7:now.getDate();
    for(let i=days-1;i>=0;i--){const d=new Date(now);d.setDate(now.getDate()-i);points.push({key:key(d),label:range==="day"?"Σήμερα":new Intl.DateTimeFormat("el-GR",{day:"numeric",month:"short"}).format(d),amount:0,count:0});}
  }
  const index=new Map(points.map((p,i)=>[p.key,i]));
  bookings.forEach(b=>{const d=parseDate(b.date||b.datetime||b.start||b.appointmentDate);if(!d||d>now)return;const k=range==="year"?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`:key(d);const i=index.get(k);if(i===undefined)return;const price=Number(b.price??b.servicePrice??0);points[i].amount+=Number.isFinite(price)?price:0;points[i].count++;});
  const max=Math.max(1,...points.map(p=>p.amount));const width=760,height=210,pad=24,base=height-34,top=16,step=(width-pad*2)/Math.max(1,points.length-1);
  const coords=points.map((p,i)=>({x:pad+i*step,y:base-(p.amount/max)*(base-top)}));
  const line=coords.map((p,i)=>`${i?"L":"M"} ${p.x} ${p.y}`).join(" ");
  const area=`${line} L ${coords[coords.length-1]?.x||pad} ${base} L ${coords[0]?.x||pad} ${base} Z`;
  const total=points.reduce((s,p)=>s+p.amount,0),count=points.reduce((s,p)=>s+p.count,0);
  return <section className="panel revenue-chart-panel"><div className="panel-heading chart-heading"><div><div className="admin-eyebrow">BUSINESS PERFORMANCE</div><h2>Πορεία επιχείρησης</h2><p>Έσοδα και κρατήσεις με βάση τα καταχωρημένα ραντεβού.</p></div><div className="chart-range">{[["day","Ημέρα"],["week","7 ημέρες"],["month","Μήνας"],["year","Έτος"]].map(([id,label])=><button key={id} className={range===id?"selected":""} onClick={()=>setRange(id)}>{label}</button>)}</div></div>
    <div className="chart-summary"><div><small>ΕΣΟΔΑ ΠΕΡΙΟΔΟΥ</small><strong>{money(total)}</strong></div><div><small>ΚΡΑΤΗΣΕΙΣ ΠΕΡΙΟΔΟΥ</small><strong>{count}</strong></div><span className="chart-period">{range==="day"?"Σήμερα":range==="week"?"Τελευταίες 7 ημέρες":range==="month"?"Από την αρχή του μήνα":"Από την αρχή του έτους"}</span></div>
    <div className="chart-canvas"><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Γράφημα εσόδων ανά ημέρα"><defs><linearGradient id="nelaChartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#d7b875" stopOpacity=".3"/><stop offset="100%" stopColor="#d7b875" stopOpacity="0"/></linearGradient></defs>{[0,1,2,3].map(i=><line key={i} x1={pad} x2={width-pad} y1={top+i*(base-top)/3} y2={top+i*(base-top)/3} stroke="rgba(218,187,123,.12)" strokeDasharray="4 6"/>)}<path d={area} fill="url(#nelaChartFill)"/><path d={line} fill="none" stroke="#d7b875" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>{coords.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r={points.length>18?2.5:4} fill="#e8d19f" stroke="#17140e" strokeWidth="2"><title>{points[i].label}: {money(points[i].amount)} · {points[i].count} κρατήσεις</title></circle>)}</svg></div>
    <div className="chart-labels">{points.filter((p,i)=>range==="year"||i===0||i===points.length-1||i%Math.max(1,Math.ceil(points.length/6))===0).map(p=><span key={p.key}>{p.label}</span>)}</div>
    {!count&&<div className="chart-empty">Μόλις καταχωρηθούν ραντεβού, η πορεία της επιχείρησής σου θα εμφανιστεί εδώ.</div>}
  </section>;
}
