
import { useEffect, useMemo, useRef, useState } from "react";
import "./LandingPage.css";
import { NELA_LOGO_DATA, NELA_MARK_DATA } from "./NelaLogo";
import defaultBusinessData from "./businessData";

const CLIENTS_KEY = "nelaClients";
const USER_KEY = "nelaUser";
const ACTIVE_CLIENT_KEY = "nelaActiveClient";
const BUSINESS_KEY = "nelaBusinesses";
const BUSINESS_USER_KEY = "nelaBusinessUser";
const BUSINESS_TOKEN_KEY = "nelaBusinessToken";
const BOOKINGS_KEY = "nelaBookings";
const HISTORY_KEY = "nelaConversationHistory";
const MEMORY_KEY = "nelaClientMemory";
const THEME_KEY = "nelaTheme";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  (["localhost", "127.0.0.1"].includes(window.location.hostname) ? "http://localhost:3001" : "https://nela-backend-1kre.onrender.com")
).replace(/\/+$/, "").replace(/\/chat$/i, "");

const API_URL = API_BASE_URL ? `${API_BASE_URL}/chat` : null;

const categories = [
  "Beauty Salon",
  "Hair Salon",
  "Barbershop",
  "Nail Salon",
  "Nail Studio",
  "Spa & Massage",
  "Makeup Artist",
  "Eyebrow & Lash Studio",
  "Tattoo & Piercing Studio",
  "Medical Clinic",
  "General Practitioner",
  "Dentist",
  "Orthodontist",
  "Pediatrician",
  "Dermatologist",
  "Cardiologist",
  "Gynecologist",
  "Ophthalmologist",
  "ENT Specialist",
  "Orthopedist",
  "Physiotherapist",
  "Psychologist",
  "Psychiatrist",
  "Speech Therapist",
  "Nutritionist / Dietitian",
  "Veterinarian",
  "Veterinary Clinic",
  "Pet Grooming",
  "Accountant",
  "Tax Consultant",
  "Lawyer / Law Firm",
  "Notary",
  "Real Estate Agency",
  "Insurance Agency",
  "Financial Advisor",
  "Marketing Agency",
  "Digital Marketing",
  "Advertising Agency",
  "IT Services",
  "Consulting",
  "Education & Tutoring",
  "Language School",
  "Driving School",
  "Fitness & Gym",
  "Personal Trainer",
  "Yoga & Pilates",
  "Car Repair & Service",
  "Car Wash & Detailing",
  "Photography Studio",
  "Event Planning",
  "Restaurant",
  "Cafe",
  "Catering",
  "Cleaning Services",
  "Home & Property Services",
  "General Business",
  "Other",
];

/* =========================================================
   STORAGE HELPERS
========================================================= */

function readStorage(key, fallback = []) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error("NELA storage error:", error);
    return false;
  }
}

function createId() {
  if (crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return Date.now() + "-" + Math.random().toString(36).slice(2);
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function getClientName(client) {
  if (!client) return "Customer";

  if (client.name) return client.name;

  const firstName = client.firstName || "";
  const lastName = client.lastName || "";

  return (firstName + " " + lastName).trim() || "Customer";
}

function getAppointmentDate(appointment) {
  const value =
    appointment.date ||
    appointment.datetime ||
    appointment.start ||
    "";

  if (!value) return new Date(0);

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? new Date(0) : date;
}

function getClientAppointments(client) {
  const ownAppointments = Array.isArray(client?.appointments)
    ? client.appointments
    : [];

  const allBookings = readStorage(BOOKINGS_KEY, []);

  const linkedBookings = Array.isArray(allBookings)
    ? allBookings.filter(
        (booking) =>
          booking.clientId === client?.id ||
          booking.userId === client?.id ||
          normalizeEmail(booking.email) ===
            normalizeEmail(client?.email)
      )
    : [];

  const combined = [...ownAppointments, ...linkedBookings];

  return combined.filter(
    (appointment, index, array) =>
      array.findIndex(
        (item) =>
          item.id &&
          appointment.id &&
          item.id === appointment.id
      ) === index
  );
}

function getHistoryForClient(clientId) {
  const history = readStorage(HISTORY_KEY, []);

  if (!Array.isArray(history)) return [];

  return history
    .filter((item) => item && (item.clientId === clientId || !item.clientId))
    .map((item) => {
      const content = String(item.content ?? item.text ?? item.message ?? "").trim();
      const rawRole = String(item.role || item.sender || "").toLowerCase();
      const role = ["assistant", "ai", "bot", "model", "nela"].includes(rawRole)
        ? "assistant"
        : ["user", "customer", "human"].includes(rawRole)
          ? "user"
          : rawRole;
      return { ...item, role, content };
    })
    .filter((item) => item.content && ["user", "assistant"].includes(item.role))
    .sort((a, b) => new Date(a.timestamp || 0) - new Date(b.timestamp || 0));
}

/* =========================================================
   REUSABLE FORM FIELD
========================================================= */

function Field({
  label,
  name,
  value,
  onChange,
  type = "text",
  placeholder,
  required = true,
  options,
  autoComplete,
}) {
  const [visible, setVisible] = useState(false);

  const isPassword = type === "password";

  return (
    <label className="nela-field">
      <span>{label}</span>

      {options ? (
        <select
          name={name}
          value={value}
          onChange={onChange}
          required={required}
        >
          <option value="">Επιλέξτε κατηγορία</option>

          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <div className="nela-input-wrap">
          <input
            name={name}
            type={isPassword && visible ? "text" : type}
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            required={required}
            autoComplete={autoComplete}
          />

          {isPassword && (
            <button
              type="button"
              className="nela-eye"
              onClick={() => setVisible(!visible)}
            >
              {visible ? "Hide" : "Show"}
            </button>
          )}
        </div>
      )}
    </label>
  );
}

/* =========================================================
   MAIN LANDING PAGE
========================================================= */

function getOpeningRanges(opening) {
  if (!opening || typeof opening === "boolean") return [];
  if (typeof opening === "string") {
    if (/κλειστ|closed|off/i.test(opening)) return [];
    const matches = [...opening.matchAll(/(\d{1,2}:\d{2})\s*(?:-|–|—|έως|to)\s*(\d{1,2}:\d{2})/gi)];
    return matches.map((match) => [match[1], match[2]]);
  }
  if (Array.isArray(opening)) {
    if (opening.length === 2 && opening.every((value) => typeof value === "string" && /^\d{1,2}:\d{2}$/.test(value.trim()))) {
      return [[opening[0], opening[1]]];
    }
    return opening.flatMap(getOpeningRanges);
  }
  if (typeof opening === "object") {
    if (opening.closed === true || opening.isClosed === true || opening.enabled === false) return [];
    const start = opening.open ?? opening.start ?? opening.from ?? opening.opening;
    const end = opening.close ?? opening.end ?? opening.to ?? opening.closing;
    if (start != null && end != null) return getOpeningRanges([String(start), String(end)]);
    if (opening.hours != null) return getOpeningRanges(opening.hours);
    if (opening.slots != null) return getOpeningRanges(opening.slots);
  }
  return [];
}

function getWeekdayOpeningHours(hours, weekday) {
  if (!hours || typeof hours !== "object") return null;
  const aliases = {
    monday: ["monday", "mon", "δευτερα", "δευτέρα"],
    tuesday: ["tuesday", "tue", "tues", "τριτη", "τρίτη"],
    wednesday: ["wednesday", "wed", "τεταρτη", "τετάρτη"],
    thursday: ["thursday", "thu", "thur", "thurs", "πεμπτη", "πέμπτη"],
    friday: ["friday", "fri", "παρασκευη", "παρασκευή"],
    saturday: ["saturday", "sat", "σαββατο", "σάββατο"],
    sunday: ["sunday", "sun", "κυριακη", "κυριακή"],
  };
  const keys = aliases[weekday] || [weekday];
  const found = Object.keys(hours).find((key) => keys.includes(String(key).toLocaleLowerCase("el").normalize("NFD").replace(/[\u0300-\u036f]/g, "")));
  return found ? hours[found] : null;
}

function normalizeServiceText(value) {
  const original = String(value || "").toLocaleLowerCase("el-GR").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[ς]/g, "σ")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const greeklish = original
    .replace(/oy/g, "ου").replace(/ou/g, "ου")
    .replace(/th/g, "θ").replace(/ps/g, "ψ").replace(/ks/g, "ξ")
    .replace(/ch/g, "χ").replace(/tz/g, "τζ").replace(/ts/g, "τσ")
    .replace(/mp/g, "μπ").replace(/nt/g, "ντ").replace(/gk/g, "γκ")
    .replace(/ai/g, "αι").replace(/ei/g, "ει").replace(/oi/g, "οι")
    .replace(/y/g, "ι")
    .replace(/[a-z]/g, letter => ({a:"α",b:"β",c:"κ",d:"δ",e:"ε",f:"φ",g:"γ",h:"η",i:"ι",j:"τζ",k:"κ",l:"λ",m:"μ",n:"ν",o:"ο",p:"π",q:"κ",r:"ρ",s:"σ",t:"τ",u:"υ",v:"β",w:"ω",x:"χ",z:"ζ"}[letter] || letter));
  return original === greeklish ? original : original + " " + greeklish;
}
function getBookingIntakeQuestions(category, service) {
  const type = normalizeServiceText(category);
  const svc = normalizeServiceText(service);
  if (/dent|odont|οδοντ/.test(type) || /δοντι|σφραγ|απονευρ|εμφυτευ|καθαρισμο δοντι/.test(svc)) return [
    "Ποιος είναι ο βασικός λόγος της επίσκεψης; Για παράδειγμα, έλεγχος, καθαρισμός, πόνος, σφράγισμα ή κάτι άλλο;",
    "Έχεις κάποιο σύμπτωμα, όπως πόνο, ευαισθησία, πρήξιμο ή αιμορραγία; Αν ναι, σε ποιο σημείο;",
    "Τι θα ήθελες να αξιολογήσει ή να κάνει ο οδοντίατρος; Αν δεν είσαι σίγουρος/η, γράψε «να το αξιολογήσει ο γιατρός»."
  ];
  if (/ophthalm|οφθαλμ|optician|οπτικ/.test(type) || /ματι|ορασ|γυαλ|φακους/.test(svc)) return [
    "Ποιος είναι ο λόγος της επίσκεψης; Έλεγχος όρασης, νέα ή αλλαγή γυαλιών, φακοί επαφής ή κάποιο πρόβλημα στα μάτια;",
    "Έχεις συμπτώματα όπως θολή όραση, πόνο, κοκκίνισμα, ξηρότητα ή πονοκεφάλους; Από πότε;",
    "Θέλεις κυρίως έλεγχο/μέτρηση βαθμών, αξιολόγηση συμπτωμάτων ή συνταγή για γυαλιά ή φακούς;"
  ];
  if (/doctor|medical|clinic|ιατρ|κλινικ|physician|παθολογ|καρδιολογ|δερματολογ|ορθοπαιδ|γυναικολ|παιδιατρ|νευρολογ/.test(type)) return [
    "Ποιος είναι ο λόγος του ραντεβού και τι θα ήθελες να αξιολογήσει ο γιατρός;",
    "Τι συμπτώματα έχεις, σε ποιο σημείο και από πότε εμφανίστηκαν;",
    "Υπάρχει κάτι σχετικό που θα ήταν χρήσιμο να γνωρίζει ο γιατρός, όπως προηγούμενη εξέταση ή αγωγή; Μην αναφέρεις στοιχεία που δεν θέλεις να μοιραστείς."
  ];
  if (/hair|κομμω|salon/.test(type)) return [
    "Τι αποτέλεσμα θα ήθελες να πετύχεις; Αν αφορά βαφή, μπορείς να περιγράψεις το τωρινό και το επιθυμητό χρώμα;"
  ];
  if (/barber|κουρει|ανδρικ/.test(type)) return [];
  if (/beauty|αισθητ|spa|massage|μασαζ/.test(type)) return [
    "Υπάρχει κάποια προτίμηση ή ανάγκη που θα θέλατε να γνωρίζει ο/η επαγγελματίας πριν από το ραντεβού;"
  ];
  if (/physio|φυσικοθεραπε/.test(type)) return [
    "Σε ποιο σημείο χρειάζεσαι φυσικοθεραπεία και ποιος είναι ο λόγος (τραυματισμός, πόνος, αποκατάσταση ή άλλο);",
    "Από πότε υπάρχει το πρόβλημα και επηρεάζει την κίνηση ή την καθημερινότητά σου;"
  ];
  if (/psych|ψυχολ|θεραπευτ/.test(type)) return [
    "Τι θα ήθελες να συζητήσεις ή ποιος είναι ο βασικός λόγος που αναζητάς συνεδρία; Μοιράσου μόνο όσα αισθάνεσαι άνετα.",
    "Έχεις προτίμηση για ατομική συνεδρία, συμβουλευτική ή κάτι άλλο που προσφέρει ο/η επαγγελματίας;"
  ];
  if (/vet|κτηνιατρ/.test(type)) return [
    "Για ποιο ζώο κλείνεις ραντεβού και ποια είναι η ηλικία του;",
    "Ποιος είναι ο λόγος της επίσκεψης και τι συμπτώματα έχει παρατηρήσει το ζώο;"
  ];
  if (/account|λογιστ/.test(type)) return [
    "Για ποιο θέμα χρειάζεσαι τον/την λογιστή/λογίστρια; Για παράδειγμα, φορολογική δήλωση, έναρξη επιχείρησης, ΦΠΑ, μισθοδοσία ή άλλο;",
    "Υπάρχει κάποια προθεσμία ή συγκεκριμένο έγγραφο που αφορά το ραντεβού;"
  ];
  if (/law|legal|δικηγορ/.test(type)) return [
    "Σε ποιον τομέα αφορά το ραντεβού; Για παράδειγμα, οικογενειακό, εργατικό, ακίνητα, συμβάσεις ή άλλο;",
    "Υπάρχει κάποια σημαντική προθεσμία ή ημερομηνία που πρέπει να γνωρίζει ο/η δικηγόρος;"
  ];
  if (/fitness|gym|personal training|γυμναστ/.test(type)) return [
    "Ποιος είναι ο βασικός σου στόχος; Για παράδειγμα, ενδυνάμωση, φυσική κατάσταση, απώλεια βάρους ή προετοιμασία για άθλημα;",
    "Έχεις προηγούμενη εμπειρία ή κάποια προτίμηση στο είδος προπόνησης;"
  ];
  if (/nail|νυχ|μανικ|πεντικ/.test(type)) return [
    "Τι υπηρεσία και αποτέλεσμα προτιμάς; Για παράδειγμα, απλό μανικιούρ, ημιμόνιμο, gel, τεχνητά νύχια ή πεντικιούρ;",
    "Χρειάζεται αφαίρεση προηγούμενου υλικού;"
  ];
  if (/laser|αποτριχ/.test(type)) return [
    "Για ποια περιοχή ενδιαφέρεσαι και πρόκειται για πρώτη συνεδρία ή επαναληπτική;",
    "Έχεις κάνει πρόσφατα αποτρίχωση με κερί ή άλλη μέθοδο στην περιοχή;"
  ];
  return [];
}
function findMatchingBusinessService(services, customerText) {
  const active = (Array.isArray(services) ? services : []).filter((item) => typeof item === "string" || item?.active !== false);
  if (!active.length) return null;
  const input = normalizeServiceText(customerText);
  const aliases = [
    [/κουρεμ|kour|haircut|fade/u, ["κουρεμα", "ανδρικο κουρεμα", "γυναικειο κουρεμα", "haircut", "fade"]],
    [/μουσι|γενειαδ|beard/u, ["περιποιηση γενειαδας", "τριμαρισμα γενειαδας", "beard trim"]],
    [/ξυρισ|shav/u, ["ξυρισμα", "παραδοσιακο ξυρισμα", "shave"]],
    [/βαφ|color/u, ["βαφη", "βαψιμο", "χρωμα", "color"]],
    [/χτενισ|styling/u, ["χτενισμα", "styling"]],
    [/μανικ|nail|gel/u, ["μανικιουρ", "ημιμονιμο", "gel"]],
    [/πεντικ/u, ["πεντικιουρ"]],
    [/σφραγ|filling/u, ["σφραγισμα", "εμφραξη", "filling"]],
    [/καθαρισμ.*δοντ|dental clean/u, ["καθαρισμος δοντιων", "οδοντιατρικος καθαρισμος"]],
    [/απονευρ|root canal/u, ["απονευρωση", "root canal"]],
    [/εξαγωγ|extraction/u, ["εξαγωγη δοντιου", "extraction"]],
    [/εμφυτευ|implant/u, ["εμφυτευμα", "εμφυτευματα", "implant"]],
    [/οφθαλμ|ορασ|eye exam/u, ["εξεταση ματιων", "ελεγχος ορασης", "οφθαλμολογικος ελεγχος"]],
    [/γυαλ|glasses|spectacle/u, ["γυαλια ορασεως", "μετρηση βαθμων", "συνταγη γυαλιων"]]
  ];
  const aliasesForInput = aliases.find(([pattern]) => pattern.test(input))?.[1] || [];
  const scored = active.map((item) => {
    const name = typeof item === "string" ? item : item?.name;
    const candidate = normalizeServiceText(name);
    if (!candidate) return null;
    let score = candidate === input ? 100 : (candidate.includes(input) || input.includes(candidate) ? 80 : 0);
    if (!score && aliasesForInput.some(alias => candidate === normalizeServiceText(alias) || candidate.includes(normalizeServiceText(alias)) || normalizeServiceText(alias).includes(candidate))) score = 70;
    if (!score) score = input.split(" ").filter(word => word.length > 2 && candidate.includes(word)).length * 10;
    return score ? { name, score } : null;
  }).filter(Boolean).sort((a,b) => b.score-a.score);
  if (scored.length) return scored[0].name;
  if (active.length === 1) return typeof active[0] === "string" ? active[0] : active[0]?.name;
  return null;
}

export default function LandingPage({ defaultMode = "home" } = {}) {
  const [mode, setMode] = useState(defaultMode);

  const [theme, setTheme] = useState(() => readStorage(THEME_KEY, "dark") === "light" ? "light" : "dark");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [customer, setCustomer] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [business, setBusiness] = useState({
    businessName: "",
    ownerName: "",
    email: "",
    phone: "",
    category: "",
    address: "",
    area: "",
    city: "",
    postalCode: "",
    website: "",
    description: "",
    services: "",
    employeeCount: "",
    taxId: "",
    staffNames: "",
    password: "",
    confirmPassword: "",
  });

  const [login, setLogin] = useState({
    email: "",
    password: "",
  });
  const [recoveryEmail,setRecoveryEmail]=useState("");
  const [recoveryAccountType,setRecoveryAccountType]=useState("customer");
  const [resetToken,setResetToken]=useState("");
  const [resetPassword,setResetPassword]=useState("");
  const [resetPasswordConfirm,setResetPasswordConfirm]=useState("");


  const [currentUser, setCurrentUser] = useState(() => {
    const savedUser=readStorage(USER_KEY,null);
    return savedUser?.id && localStorage.getItem("nelaCustomerToken") ? savedUser : null;
  });

  const [currentBusiness, setCurrentBusiness] = useState(() =>
    readStorage(BUSINESS_USER_KEY, null)
  );

  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [showBookingPicker, setShowBookingPicker] = useState(false);
  const [selectedBookingDate, setSelectedBookingDate] = useState("");
  const [selectedBookingTime, setSelectedBookingTime] = useState("");
  const [pendingBookingBusiness, setPendingBookingBusiness] = useState(false);
  const [bookingBusiness, setBookingBusiness] = useState("");
  const [bookingBusinessRecord, setBookingBusinessRecord] = useState(null);
  const [remoteAvailability, setRemoteAvailability] = useState({});
  const [pendingBookingService, setPendingBookingService] = useState(false);
  const [bookingService, setBookingService] = useState("");
  const [bookingNeedsServiceDetail, setBookingNeedsServiceDetail] = useState(false);
  const [bookingIntakeQuestions, setBookingIntakeQuestions] = useState([]);
  const [bookingIntakeAnswers, setBookingIntakeAnswers] = useState([]);
  const [bookingIntakeIndex, setBookingIntakeIndex] = useState(0);
  const [bookingMonth, setBookingMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const chatMessagesRef = useRef(null);
  const chatInputRef = useRef(null);
  const stickToChatBottom = useRef(true);

  const [clientMemory, setClientMemory] = useState({});
  const [appointments, setAppointments] = useState([]);

  const [accountSection, setAccountSection] = useState("upcoming");
  const [appointmentFilter, setAppointmentFilter] =
    useState("upcoming");

  const [menuOpen, setMenuOpen] = useState(false);

  /* =======================================================
     INITIALIZATION
  ======================================================= */

  useEffect(() => {
    const params=new URLSearchParams(window.location.search);
    const auth=params.get("auth"),token=params.get("token"),accountType=params.get("accountType")==="business"?"business":"customer";
    if(!auth||!token)return;
    setRecoveryAccountType(accountType);
    if(auth==="verify_email"){
      fetch(`${API_BASE_URL.replace(/\/api$/i,"")}/api/auth/verify-email`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token})})
        .then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Verification failed.");setMessage("Your email has been verified. You can now sign in.");setMode(accountType==="business"?"business-login":"login");})
        .catch(e=>setError(e.message||"Email verification failed."));
    }else if(auth==="password_reset"){setResetToken(token);setMode("reset-password");}
    window.history.replaceState({},document.title,window.location.pathname);
  }, []);

  useEffect(() => {
    const legacy=readStorage(CLIENTS_KEY,[]);
    if(Array.isArray(legacy)){
      const safe=legacy.map(({password,...client})=>client);
      writeStorage(CLIENTS_KEY,safe);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (error) {
      console.error("NELA theme preference could not be saved:", error);
    }
  }, [theme]);

  useEffect(() => {
    const syncTheme = (event) => {
      if (event.key === THEME_KEY) {
        setTheme(event.newValue === "light" ? "light" : "dark");
      }
    };
    window.addEventListener("storage", syncTheme);
    return () => window.removeEventListener("storage", syncTheme);
  }, []);

  useEffect(() => {
    if (!currentUser?.id) return;
    const token=localStorage.getItem("nelaCustomerToken");
    if(token){
      setClientMemory(readStorage(MEMORY_KEY,{})[currentUser.id]||{});
      setChatMessages([]);
      fetch(`${API_BASE_URL.replace(/\/api$/i,"")}/api/customer/bookings`,{headers:{Authorization:"Bearer "+token}})
        .then(r=>r.ok?r.json():Promise.reject(new Error("Could not load appointments")))
        .then(data=>{
          const mapped=(data.bookings||[]).map(b=>{const start=new Date(b.starts_at);return {
            id:b.id,businessId:b.business_id,businessCode:b.public_code,businessName:b.business_name,
            clientId:currentUser.id,customerName:b.customer_name,service:b.service_name,employee:b.employee_name||"",
            date:start.toLocaleDateString("en-CA",{timeZone:"Europe/Athens"}),
            time:start.toLocaleTimeString("en-GB",{timeZone:"Europe/Athens",hour:"2-digit",minute:"2-digit"}),
            status:b.status,createdAt:b.created_at
          };});
          setAppointments(mapped);
        }).catch(err=>console.error("NELA customer appointments:",err));
      return;
    }
    const clients=readStorage(CLIENTS_KEY,[]);
    const found=Array.isArray(clients)?clients.find(client=>client.id===currentUser.id):null;
    if(!found){
      localStorage.removeItem(USER_KEY);localStorage.removeItem(ACTIVE_CLIENT_KEY);
      setCurrentUser(null);setAppointments([]);setClientMemory({});setChatMessages([]);setMode("home");return;
    }
    setCurrentUser(found);setAppointments(getClientAppointments(found));
    setClientMemory(readStorage(MEMORY_KEY,{})[found.id]||found.memory||{});setChatMessages([]);
  }, []);

  useEffect(() => {
    const container = chatMessagesRef.current;
    if (!container || !stickToChatBottom.current) return;
    const frame = window.requestAnimationFrame(() => { container.scrollTop = container.scrollHeight; });
    return () => window.cancelAnimationFrame(frame);
  }, [chatMessages, chatLoading, showBookingPicker]);

  useEffect(() => {
    const container = chatMessagesRef.current;
    if (!container) return;
    const onScroll = () => { stickToChatBottom.current = container.scrollHeight - container.scrollTop - container.clientHeight < 70; };
    container.addEventListener("scroll", onScroll, { passive: true });
    return () => container.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!showBookingPicker || !bookingBusinessRecord?.code || !API_BASE_URL) return;
    const from = new Date(bookingMonth.getFullYear(), bookingMonth.getMonth(), 1);
    const to = new Date(bookingMonth.getFullYear(), bookingMonth.getMonth() + 1, 1);
    let cancelled = false;
    const params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
    fetch(`${API_BASE_URL.replace(/\/api$/i, "")}/api/businesses/${encodeURIComponent(bookingBusinessRecord.code)}/availability?${params}`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Availability unavailable")))
      .then((data) => {
        if (cancelled) return;
        const busy = [...(Array.isArray(data.busy) ? data.busy : Array.isArray(data.bookings) ? data.bookings : Array.isArray(data.appointments) ? data.appointments : []), ...(Array.isArray(data.blocks) ? data.blocks : [])];
        const services = bookingBusinessRecord.services || [];
        const selected = services.find((service) => String(service.name || service).toLocaleLowerCase() === String(bookingService).toLocaleLowerCase());
        const duration = Math.max(15, Number(selected?.duration) || 30);
        const hours = bookingBusinessRecord.openingHours || {};
        const days = {};
        const cursor = new Date(from);
        while (cursor < to) {
          const key = cursor.getFullYear() + "-" + String(cursor.getMonth() + 1).padStart(2, "0") + "-" + String(cursor.getDate()).padStart(2, "0");
          const weekday = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][cursor.getDay()];
          const ranges = getOpeningRanges(getWeekdayOpeningHours(hours, weekday));
          const slots = [];
          const toMinutes = (value) => { const [hour, minute] = String(value).split(":").map(Number); return hour * 60 + minute; };
          for (const [rangeStart, rangeEnd] of ranges) {
            for (let minute = toMinutes(rangeStart); minute + duration <= toMinutes(rangeEnd); minute += 30) {
              const slot = String(Math.floor(minute / 60)).padStart(2, "0") + ":" + String(minute % 60).padStart(2, "0");
              const start = new Date(cursor);
              start.setHours(Math.floor(minute / 60), minute % 60, 0, 0);
              const end = new Date(start.getTime() + duration * 60000);
              if (start <= new Date()) continue;
              const overlap = busy.some((item) => {
                const busyStart = new Date(item.starts_at || item.startsAt || item.start);
                const busyEnd = new Date(item.ends_at || item.endsAt || item.end);
                return !Number.isNaN(busyStart.getTime()) && !Number.isNaN(busyEnd.getTime()) && busyStart < end && busyEnd > start;
              });
              if (!overlap && !slots.includes(slot)) slots.push(slot);
            }
          }
          days[key] = slots;
          cursor.setDate(cursor.getDate() + 1);
        }
        setRemoteAvailability(days);
      })
      .catch((error) => {
        if (!cancelled) {
          console.error("NELA business availability:", error);
          setRemoteAvailability({});
        }
      });
    return () => { cancelled = true; };
  }, [showBookingPicker, bookingBusinessRecord?.code, bookingMonth, bookingService]);

  useEffect(() => {
    if (!chatLoading && mode === "chat") {
      const frame = window.requestAnimationFrame(() => chatInputRef.current?.focus());
      return () => window.cancelAnimationFrame(frame);
    }
  }, [chatLoading, mode]);

  /* =======================================================
     GENERAL HELPERS
  ======================================================= */

  const validEmail = (email) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const changeMode = (newMode) => {
    setError("");
    setMessage("");
    setMenuOpen(false);

    // Account pages and chat are private areas; require a verified local
    // customer record before navigating into either one.
    if ((newMode === "account" || newMode === "chat") && !currentUser?.id) {
      setMode("login");
      return;
    }

    setMode(newMode);
    if (newMode === "home") {
      // Returning to the homepage should always reveal the hero, especially on mobile.
      window.requestAnimationFrame(() => window.scrollTo({ top: 0, left: 0, behavior: "auto" }));
    }
  };

  const updateCustomer = (event) => {
    setCustomer((previous) => ({
      ...previous,
      [event.target.name]: event.target.value,
    }));
  };

  const updateBusiness = (event) => {
    setBusiness((previous) => ({
      ...previous,
      [event.target.name]: event.target.value,
    }));
  };

  const updateLogin = (event) => {
    setLogin((previous) => ({
      ...previous,
      [event.target.name]: event.target.value,
    }));
  };

  /* =======================================================
     CUSTOMER REGISTRATION
  ======================================================= */

  const registerCustomer = async (event) => {
    event.preventDefault();
    setError(""); setMessage("");
    const name=customer.name.trim(),email=normalizeEmail(customer.email);
    if(!name||!validEmail(email)){setError("Please enter your full name and a valid email address.");return;}
    if(customer.password.length<10){setError("Your password must contain at least 10 characters.");return;}
    if(customer.password!==customer.confirmPassword){setError("Passwords do not match.");return;}
    try{
      const response=await fetch(`${API_BASE_URL.replace(/\/api$/i,"")}/api/customers/register`,{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({fullName:name,email,phone:customer.phone||"",password:customer.password})
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.message||({EMAIL_ALREADY_REGISTERED:"An account with this email already exists.",EMAIL_DELIVERY_NOT_CONFIGURED:"Email verification is not configured yet. Please contact NELA support."}[data.error]||"Could not create your account."));
      setMessage("Account created successfully. You can now sign in.");
      setMode("login");setLogin({email,password:""});setCustomer({name:"",email:"",phone:"",password:"",confirmPassword:""});
    }catch(error){setError(error.message||"Could not connect to NELA.");}
  };

  /* =======================================================
     CUSTOMER LOGIN
  ======================================================= */

  /* =======================================================
     CUSTOMER LOGIN
  ======================================================= */

  const requestPasswordReset=async(event)=>{
    event.preventDefault();setError("");setMessage("");
    try{
      const response=await fetch(`${API_BASE_URL.replace(/\/api$/i,"")}/api/auth/forgot-password`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:normalizeEmail(recoveryEmail),accountType:recoveryAccountType==="business"?"business":"customer"})});
      const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Could not send reset email.");
      setMessage("If an account exists, password reset instructions have been sent to its email address.");
    }catch(error){setError(error.message||"Password reset request failed.");}
  };
  const submitNewPassword=async(event)=>{
    event.preventDefault();setError("");setMessage("");
    if(resetPassword.length<10){setError("Your new password must contain at least 10 characters.");return;}
    if(resetPassword!==resetPasswordConfirm){setError("Passwords do not match.");return;}
    try{
      const response=await fetch(`${API_BASE_URL.replace(/\/api$/i,"")}/api/auth/reset-password`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token:resetToken,password:resetPassword})});
      const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Password reset failed.");
      setResetToken("");setResetPassword("");setResetPasswordConfirm("");setMessage("Your password has been updated. Please sign in.");setMode(recoveryAccountType==="business"?"business-login":"login");
    }catch(error){setError(error.message||"Password reset failed.");}
  };

  const loginCustomer = async (event) => {
    event.preventDefault();setError("");setMessage("");
    const email=normalizeEmail(login.email);
    try{
      const response=await fetch(`${API_BASE_URL.replace(/\/api$/i,"")}/api/customers/login`,{
        method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password:login.password})
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(({INVALID_CREDENTIALS:"Incorrect email or password.",EMAIL_NOT_VERIFIED:"Please verify your email before signing in.",TOO_MANY_ATTEMPTS:"Too many attempts. Try again later."}[data.error]||"Customer login failed."));
      const user={id:data.customer.id,name:data.customer.fullName,firstName:data.customer.fullName?.split(" ")[0]||"",lastName:data.customer.fullName?.split(" ").slice(1).join(" ")||"",email:data.customer.email,phone:data.customer.phone||""};
      writeStorage(USER_KEY,user);localStorage.setItem("nelaCustomerToken",data.token);
      localStorage.removeItem(ACTIVE_CLIENT_KEY);
      let customerBookings=[];
      try{
        const bookingsResponse=await fetch(`${API_BASE_URL.replace(/\/api$/i,"")}/api/customer/bookings`,{headers:{Authorization:"Bearer "+data.token}});
        const bookingsData=await bookingsResponse.json().catch(()=>({}));
        if(bookingsResponse.ok)customerBookings=(bookingsData.bookings||[]).map(b=>{const start=new Date(b.starts_at);return {
          id:b.id,businessId:b.business_id,businessCode:b.public_code,businessName:b.business_name,clientId:user.id,
          customerName:b.customer_name,service:b.service_name,employee:b.employee_name||"",
          date:start.toLocaleDateString("en-CA",{timeZone:"Europe/Athens"}),
          time:start.toLocaleTimeString("en-GB",{timeZone:"Europe/Athens",hour:"2-digit",minute:"2-digit"}),
          status:b.status,createdAt:b.created_at
        };});
      }catch(loadError){console.error("Could not load customer bookings:",loadError);}
      setCurrentUser(user);setAppointments(customerBookings);setClientMemory({});setChatMessages([]);
      setLogin({email:"",password:""});setMode("chat");setMenuOpen(false);
    }catch(error){setError(error.message||"Could not connect to NELA.");}
  };

  /* =======================================================
     BUSINESS REGISTRATION
  ======================================================= */

  /* =======================================================
     BUSINESS REGISTRATION
  ======================================================= */

  const registerBusiness = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    const email = normalizeEmail(business.email);
    if (!business.businessName.trim() || !business.ownerName.trim() || !business.category) {
      setError("Please complete the business name, owner name and category.");
      return;
    }
    const taxId = business.taxId.replace(/\D/g, "");
    const taxIdValid = (() => {
      if (!/^\d{9}$/.test(taxId) || /^0+$/.test(taxId)) return false;
      let sum = 0;
      for (let i = 0; i < 8; i++) sum += Number(taxId[i]) * (2 ** (8 - i));
      return (sum % 11) % 10 === Number(taxId[8]);
    })();
    if (!taxIdValid) {
      setError("Please enter a valid 9-digit Greek VAT number (ΑΦΜ).");
      return;
    }
    if (!validEmail(email)) {
      setError("Please enter a valid business email.");
      return;
    }
    if (business.password.length < 10) {
      setError("Your password must contain at least 10 characters.");
      return;
    }
    if (business.password !== business.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!API_BASE_URL) {
      setError("The NELA business server is not configured. Please try again later.");
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL.replace(/\/api$/i, "")}/api/businesses/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: business.businessName.trim(),
          ownerName: business.ownerName.trim(),
          email,
          password: business.password,
          phone: business.phone.trim(),
          category: business.category,
          address: business.address.trim(),
          area: business.area.trim(),
          city: business.city.trim(),
          postalCode: business.postalCode.trim(),
          website: business.website.trim(),
          description: business.description.trim(),
          services: business.services,
          employeeCount: business.employeeCount.trim(),
          taxId,
          staffNames: business.staffNames.split(",").map((name) => name.trim()).filter(Boolean),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const messages = {
          EMAIL_ALREADY_REGISTERED: "This business email is already registered.",
          TAX_ID_ALREADY_REGISTERED: "This ΑΦΜ is already registered to another business.",
          INVALID_TAX_ID: "Please enter a valid 9-digit Greek VAT number (ΑΦΜ).",
          BUSINESS_CODES_EXHAUSTED: "NELA has reached its current business-code limit. Please contact support.",
          DATABASE_NOT_CONFIGURED: "Business registration is temporarily unavailable while NELA is being configured.",
        };
        throw new Error(messages[data.error] || data.message || "Business registration failed. Please try again.");
      }

      setLogin({ email, password: "" });
      setBusiness((previous) => ({ ...previous, password: "", confirmPassword: "" }));
      setMessage(`Your registration is saved for review. Business Code: ${data.business?.code || "pending"}. You can now sign in.`);
      setMode("business-login");
    } catch (registrationError) {
      setError(registrationError.message || "Could not connect to NELA. Please try again.");
    }
  };

  /* =======================================================
     BUSINESS LOGIN
  ======================================================= */

  const loginBusiness = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    const email = normalizeEmail(login.email);
    if (!API_BASE_URL) {
      setError("The NELA business server is not configured. Please try again later.");
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL.replace(/\/api$/i, "")}/api/businesses/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: login.password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const messages = {
          INVALID_CREDENTIALS: "Incorrect business email or password.",
          EMAIL_NOT_VERIFIED: "Please verify your business email before signing in.",
          BUSINESS_NOT_ACTIVE: "This business account is not currently allowed to access NELA.",
          AUTH_NOT_CONFIGURED: "Business login is not configured yet. Please contact NELA support.",
        };
        throw new Error(messages[data.error] || "Business login failed. Please try again.");
      }

      const publicBusiness = data.business;
      if (!publicBusiness?.id || !data.token) throw new Error("NELA returned an incomplete business session.");
      writeStorage(BUSINESS_USER_KEY, publicBusiness);
      localStorage.setItem(BUSINESS_TOKEN_KEY, data.token);
      setCurrentBusiness(publicBusiness);
      window.location.href = "/?admin=true";
    } catch (loginError) {
      setError(loginError.message || "Could not connect to NELA. Please try again.");
    }
  };

  /* =======================================================
     LOGOUT
  ======================================================= */

  const logout = () => {
    const confirmed = window.confirm(
      "Are you sure you want to log out?"
    );

    if (!confirmed) return;

    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(ACTIVE_CLIENT_KEY);
    localStorage.removeItem("nelaCustomerToken");

    setCurrentUser(null);
    setAppointments([]);
    setChatMessages([]);
    setClientMemory({});
    setMenuOpen(false);

    setLogin({
      email: "",
      password: "",
    });

    setMode("home");
  };

  const businessLogout = () => {
    const confirmed = window.confirm(
      "Are you sure you want to log out?"
    );

    if (!confirmed) return;

    localStorage.removeItem(BUSINESS_USER_KEY);
    localStorage.removeItem(BUSINESS_TOKEN_KEY);

    setCurrentBusiness(null);
    setMode("home");
  };

  /* =======================================================
     APPOINTMENTS
  ======================================================= */

  const saveAppointments = (updatedAppointments) => {
    if (!currentUser?.id) return;
    setAppointments(updatedAppointments);
    if(localStorage.getItem("nelaCustomerToken")) return;

    const clients = readStorage(CLIENTS_KEY, []);

    const updatedClients = clients.map((client) =>
      client.id === currentUser.id
        ? {
            ...client,
            appointments: updatedAppointments,
          }
        : client
    );

    writeStorage(CLIENTS_KEY, updatedClients);

    const allBookings = readStorage(BOOKINGS_KEY, []);

    const otherBookings = allBookings.filter(
      (booking) =>
        booking.clientId !== currentUser.id &&
        booking.userId !== currentUser.id &&
        normalizeEmail(booking.email) !==
          normalizeEmail(currentUser.email)
    );

    writeStorage(BOOKINGS_KEY, [
      ...otherBookings,
      ...updatedAppointments,
    ]);
  };

  const cancelAppointment = async (appointmentId) => {
    if(!window.confirm("Are you sure you want to cancel this appointment?"))return;
    const token=localStorage.getItem("nelaCustomerToken");
    if(token){
      try{
        const response=await fetch(`${API_BASE_URL.replace(/\/api$/i,"")}/api/customer/bookings/${encodeURIComponent(appointmentId)}/cancel`,{
          method:"PATCH",headers:{Authorization:"Bearer "+token}
        });
        const data=await response.json().catch(()=>({}));
        if(!response.ok)throw new Error(data.error||"Cancellation failed.");
        setAppointments(old=>old.map(a=>String(a.id)===String(appointmentId)?{...a,status:"cancelled",cancelledAt:new Date().toISOString()}:a));
      }catch(error){setError(error.message||"Could not cancel this appointment.");}
      return;
    }
    const updated=appointments.map(a=>a.id===appointmentId?{...a,status:"cancelled",cancelledAt:new Date().toISOString()}:a);
    saveAppointments(updated);
  };

  const upcomingAppointments = useMemo(() => {
    return appointments.filter((appointment) => {
      const status = String(appointment.status || "").toLowerCase();

      return (
        getAppointmentDate(appointment) >= new Date() &&
        status !== "cancelled" &&
        status !== "completed"
      );
    });
  }, [appointments]);

  const previousAppointments = useMemo(() => {
    return appointments.filter((appointment) => {
      const status = String(appointment.status || "").toLowerCase();

      return (
        getAppointmentDate(appointment) < new Date() ||
        status === "completed" ||
        status === "cancelled"
      );
    });
  }, [appointments]);

  /* =======================================================
     NELA MEMORY
  ======================================================= */

  const saveMemory = (newMemory) => {
    if (!currentUser?.id) return;

    const allMemory = readStorage(MEMORY_KEY, {});

    allMemory[currentUser.id] = newMemory;

    writeStorage(MEMORY_KEY, allMemory);

    setClientMemory(newMemory);

    const clients = readStorage(CLIENTS_KEY, []);

    writeStorage(
      CLIENTS_KEY,
      clients.map((client) =>
        client.id === currentUser.id
          ? { ...client, memory: newMemory }
          : client
      )
    );
  };

  /* =======================================================
     CHAT HISTORY
  ======================================================= */

  const saveChatHistory = (newHistory) => {
    if (!currentUser?.id) return;

    const history = readStorage(HISTORY_KEY, []);

    const otherMessages = Array.isArray(history)
      ? history.filter(
          (item) => item.clientId !== currentUser.id
        )
      : [];

    const userHistory = newHistory
      .map((item) => ({
        ...item,
        content: String(item.content ?? item.text ?? item.message ?? "").trim(),
        clientId: currentUser.id,
      }))
      .filter((item) => item.content && ["user", "assistant"].includes(item.role));

    writeStorage(HISTORY_KEY, [
      ...otherMessages,
      ...userHistory,
    ]);

    setChatMessages(newHistory);
  };

  /* =======================================================
     PROCESS APPOINTMENTS RETURNED BY AI
  ======================================================= */

  const processAIAppointment = (data) => {
    const possibleAppointments = [
      ...(Array.isArray(data.bookings) ? data.bookings : []),
      ...(Array.isArray(data.appointments) ? data.appointments : []),
      ...(data.booking ? [data.booking] : []),
      ...(data.appointment ? [data.appointment] : []),
    ];

    if (!possibleAppointments.length) return;

    const updated = [...appointments];

    possibleAppointments.forEach((appointment) => {
      if (!appointment || typeof appointment !== "object") return;

      const newAppointment = {
        ...appointment,
        id: appointment.id || createId(),
        clientId: currentUser.id,
        customerName: getClientName(currentUser),
        email: currentUser.email,
        status: appointment.status || "confirmed",
      };

      const exists = updated.some(
        (item) => item.id === newAppointment.id
      );

      if (!exists) {
        updated.push(newAppointment);
      }
    });

    saveAppointments(updated);
  };

  /* =======================================================
     SEND CHAT MESSAGE
  ======================================================= */

  const getBookingConfig = () => {
    try { const saved = JSON.parse(localStorage.getItem("nelaBusinessSettings") || "null"); return saved && typeof saved === "object" ? { ...defaultBusinessData, ...saved } : defaultBusinessData; }
    catch { return defaultBusinessData; }
  };

  const getOpenSlotsForDate = (date) => {
    const key = date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
    if (bookingBusinessRecord?.id && Array.isArray(remoteAvailability[key]) && remoteAvailability[key].length > 0) return remoteAvailability[key].filter((time) => /^\d{2}:(00|30)$/.test(String(time).slice(0,5)));
    const weekday = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"][date.getDay()];
    // Keep the calendar usable while the remote availability request is loading
    // or temporarily unavailable. The booking API still validates every slot.
    if (bookingBusinessRecord?.id) {
      const hours = getWeekdayOpeningHours(bookingBusinessRecord.openingHours || {}, weekday);
      const ranges = getOpeningRanges(hours);
      const service = (bookingBusinessRecord.serviceDetails || []).find((item) =>
        String(item.name || item).toLocaleLowerCase() === String(bookingService).toLocaleLowerCase()
      );
      const duration = Math.max(15, Number(service?.duration) || 30);
      const slots = [];
      const now = new Date();
      const toMinutes = (value) => {
        const [hour, minute] = String(value).split(":").map(Number);
        return hour * 60 + minute;
      };
      for (const [rangeStart, rangeEnd] of ranges) {
        for (let minute = toMinutes(rangeStart); minute + duration <= toMinutes(rangeEnd); minute += 30) {
          const time = String(Math.floor(minute / 60)).padStart(2, "0") + ":" + String(minute % 60).padStart(2, "0");
          const start = new Date(date);
          start.setHours(Math.floor(minute / 60), minute % 60, 0, 0);
          if (start > now) slots.push(time);
        }
      }
      return slots;
    }
    const hours = getBookingConfig().openingHours?.[weekday];
    if (!hours || (typeof hours === "string" && /κλειστ|closed/i.test(hours))) return [];
    const booked = readStorage(BOOKINGS_KEY, []);
    const isOccupied = (time) => booked.some((b) => {
      if (["cancelled","canceled"].includes(String(b.status || "").toLowerCase())) return false;
      return String(b.date || b.datetime || "").slice(0,10) === key && String(b.time || "").slice(0,5) === time;
    });
    if (Array.isArray(hours)) return hours.filter((time) => { const p = String(time).split(":").map(Number); if (p.length !== 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || p[1] % 30 !== 0) return false; const d = new Date(date); d.setHours(p[0],p[1],0,0); return d > new Date() && !isOccupied(String(time).slice(0,5)); });
    const match = String(hours).match(/(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/);
    if (!match) return [];
    const mins = (v) => { const p = v.split(":").map(Number); return p[0] * 60 + p[1]; };
    const slots = []; const now = new Date();
    for (let m = mins(match[1]); m + 30 <= mins(match[2]); m += 30) {
      const time = String(Math.floor(m/60)).padStart(2,"0") + ":" + String(m%60).padStart(2,"0");
      const d = new Date(date); d.setHours(Math.floor(m/60),m%60,0,0);
      if (d > now && !isOccupied(time)) slots.push(time);
    }
    return slots;
  };

  const bookingWindowStart = new Date();
  bookingWindowStart.setHours(0,0,0,0);
  const bookingWindowEnd = new Date(bookingWindowStart);
  bookingWindowEnd.setMonth(bookingWindowEnd.getMonth()+12);
  const availableCalendarDays = Array.from({length:Math.ceil((bookingWindowEnd-bookingWindowStart)/86400000)},(_,i)=>{
    const date=new Date(bookingWindowStart); date.setDate(date.getDate()+i);
    const key=date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
    return {date,key,slots:getOpenSlotsForDate(date)};
  });
  const monthDays=availableCalendarDays.filter(day=>day.date.getFullYear()===bookingMonth.getFullYear()&&day.date.getMonth()===bookingMonth.getMonth());
  const firstWeekdayOffset=(new Date(bookingMonth.getFullYear(),bookingMonth.getMonth(),1).getDay()+6)%7;
  const daysInBookingMonth=new Date(bookingMonth.getFullYear(),bookingMonth.getMonth()+1,0).getDate();
  const canGoPreviousMonth=bookingMonth>new Date(bookingWindowStart.getFullYear(),bookingWindowStart.getMonth(),1);
  const canGoNextMonth=bookingMonth<new Date(bookingWindowEnd.getFullYear(),bookingWindowEnd.getMonth(),1);

  const continueWithBookingTime = async () => {
    if (!selectedBookingDate || !/^[0-2]\d:(00|30)$/.test(selectedBookingTime) || chatLoading || !bookingBusinessRecord?.code || !bookingService) return;
    if (!API_BASE_URL) {
      setError("Το σύστημα κρατήσεων δεν είναι διαθέσιμο αυτή τη στιγμή.");
      return;
    }
    setShowBookingPicker(false);
    setChatLoading(true);
    setError("");
    try {
      const response = await fetch(API_BASE_URL.replace(/\/api$/i, "") + "/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessCode: bookingBusinessRecord.code,
          customerName: getClientName(currentUser),
          customerEmail: currentUser.email || "",
          customerPhone: currentUser.phone || currentUser.mobile || currentUser.telephone || "",
          serviceName: bookingService,
          notes: bookingIntakeAnswers.map((answer, index) => (bookingIntakeQuestions[index] || "Πληροφορία") + " " + answer).join("\n").slice(0, 1000),
          startsAt: new Date(selectedBookingDate + "T" + selectedBookingTime + ":00").toISOString(),
          endsAt: new Date(new Date(selectedBookingDate + "T" + selectedBookingTime + ":00").getTime() + Math.max(15, Number((bookingBusinessRecord.serviceDetails || []).find(s => String(s.name || s).toLowerCase() === String(bookingService).toLowerCase())?.duration) || 30) * 60000).toISOString(),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const messages = {
          SUBSCRIPTION_INACTIVE: "Η επιχείρηση δεν μπορεί να δεχτεί κρατήσεις αυτή τη στιγμή.",
          PLAN_LIMIT_REACHED: "Η επιχείρηση έφτασε το όριο κρατήσεων του πακέτου της.",
          BUSINESS_SCHEDULE_NOT_CONFIGURED: "Η επιχείρηση δεν έχει ρυθμίσει ακόμη το ωράριο κρατήσεων στο NELA.",
          TIME_SLOT_UNAVAILABLE: "Αυτή η ώρα μόλις δεσμεύτηκε ή δεν είναι πλέον διαθέσιμη. Διάλεξε άλλη ώρα.",
          SERVICE_NOT_OFFERED: "Η υπηρεσία δεν περιλαμβάνεται στον κατάλογο της επιχείρησης. Επίλεξε μία από τις διαθέσιμες υπηρεσίες.",
          ACTIVE_BUSINESS_NOT_FOUND: "Η επιχείρηση δεν είναι πλέον ενεργή στο δίκτυο του NELA.",
        };
        throw new Error(messages[data.error] || "Δεν ήταν δυνατή η ολοκλήρωση της κράτησης.");
      }

      const booking = {
        id: data.booking.id,
        businessId: data.booking.business_id,
        businessCode: bookingBusinessRecord.code,
        businessName: bookingBusinessRecord.businessName,
        clientId: currentUser.id,
        customerName: getClientName(currentUser),
        email: currentUser.email || "",
        service: bookingService,
        date: selectedBookingDate,
        time: selectedBookingTime,
        status: data.booking.status || "pending",
        createdAt: data.booking.created_at || new Date().toISOString(),
      };
      saveAppointments([...appointments, booking]);
      const label = new Date(selectedBookingDate + "T12:00:00").toLocaleDateString("el-GR", { weekday:"long", day:"numeric", month:"long", year:"numeric" });
      const userMessage = { id:createId(), role:"user", content:"Επιβεβαίωση κράτησης: " + bookingBusiness + " · " + bookingService + " · " + label + " · " + selectedBookingTime, timestamp:new Date().toISOString(), clientId:currentUser.id };
      const assistantMessage = { id:createId(), role:"assistant", content:"Το ραντεβού σου επιβεβαιώθηκε!\n\n" + bookingBusiness + "\n" + bookingService + "\n" + label + " στις " + selectedBookingTime + "\n\nΚωδικός κράτησης: " + String(booking.id).toUpperCase() + ".", timestamp:new Date().toISOString(), clientId:currentUser.id };
      saveChatHistory([...chatMessages,userMessage,assistantMessage]);
      setSelectedBookingDate("");
      setSelectedBookingTime("");
      setBookingIntakeQuestions([]);
      setBookingIntakeAnswers([]);
      setBookingIntakeIndex(0);
    } catch (bookingError) {
      setError(bookingError.message || "Δεν ήταν δυνατή η ολοκλήρωση της κράτησης.");
      setShowBookingPicker(true);
    } finally {
      setChatLoading(false);
    }
  };

  const lookupNelaBusinesses = async (term) => {
    if(!API_BASE_URL)throw new Error("NELA business directory is not configured.");
    const response=await fetch(`${API_BASE_URL.replace(/\/api$/i,"")}/api/businesses/search?q=${encodeURIComponent(String(term||"").trim())}`);
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.message||"Business directory lookup failed.");
    return (Array.isArray(data.businesses)?data.businesses:[]).map(item=>({
      id:item.id||item.public_code,code:item.public_code||item.code,businessName:item.display_name||item.businessName,
      category:item.category,area:item.area,city:item.city,address:item.address,
      services:(Array.isArray(item.services)?item.services:[]).filter(s=>typeof s==="string" || s?.active !== false).map(s=>typeof s==="string"?s:s?.name).filter(Boolean),
      serviceDetails:(Array.isArray(item.services)?item.services:[]).filter(s=>typeof s==="string" || s?.active !== false),openingHours:item.opening_hours||item.openingHours||{}
    }));
  };

  const appendBookingAssistantMessage = (userText, assistantText) => {
    const userMessage = { id:createId(), role:"user", content:userText, timestamp:new Date().toISOString(), clientId:currentUser.id };
    const assistantMessage = { id:createId(), role:"assistant", content:assistantText, timestamp:new Date().toISOString(), clientId:currentUser.id };
    saveChatHistory([...chatMessages,userMessage,assistantMessage]);
  };

  const sendMessage = async (event, presetText = "", skipBookingFlow = false) => {
    if (event) event.preventDefault();

    const text = String(presetText || chatInput).trim();

    if (!text || chatLoading || !currentUser) return;

    setChatInput("");
    setError("");
    stickToChatBottom.current = true;

    // Detect a service/category directly from the customer's message.
    // This also handles a service answer after NELA asks "what kind of appointment?".
    const normalizedText = normalizeServiceText(text);
    const accountingIntent = /(λογιστ|λογιστικ)/i.test(normalizedText);
    const serviceIntent = /(κούρεμ|κουρεμ|barber|fade|ξυρισμ|χτένισ|βαφ(ή|η)|ανταύγει|κομμωτ|μανικιούρ|πεντικιούρ|νύχ|νυχι|gel|ημιμόνιμ|καθαρισμ(ό|ο) προσώπου|μασάζ|massage|οδοντ|δοντι|σφραγισμ|απονεύρωσ|εμφύτευμ|οφθαλμ|οφθαλμίατρ|γιατρ|ιατρ|παθολογ|καρδιολογ|δερματολογ|ορθοπαιδ|γυναικολ|κτηνιατρ|φυσικοθεραπε|ψυχολόγ|λογιστ|λογιστικ|φορολογ|δήλωσ(η|εις)|συμβουλευτικ|δικηγορ|γυμναστικ|personal training)/i.test(normalizedText);
    const bookingIntent = /\\b(book|booking|appointment|reservation)\\b|ραντεβού|κλείσ(ω|ουμε)|κρατήσ(ω|ουμε)/i.test(text);

    // If the customer has already named the service, store it immediately.
    // Ask only for the business next, then open the calendar automatically.
    if (!skipBookingFlow && !pendingBookingBusiness && !pendingBookingService && serviceIntent) {
      let matches = [];
      try { matches = await lookupNelaBusinesses(text); }
      catch (lookupError) { console.error("NELA business lookup:", lookupError); }

      if (!matches.length) {
        appendBookingAssistantMessage(text, "Αυτή τη στιγμή δεν βρήκα ενεργή συνεργαζόμενη επιχείρηση στο δίκτυο του NELA για αυτό που ζητάς. Μπορείς να μου δώσεις τον τετραψήφιο κωδικό, το όνομα ή την περιοχή της επιχείρησης;");
        setPendingBookingBusiness(true);
        setBookingService(text);
        setBookingNeedsServiceDetail(true);
        return;
      }

      if (matches.length > 1) {
        const choices = matches.map((item) => "• " + item.businessName + " — κωδικός " + item.code + " — " + [item.area,item.city].filter(Boolean).join(", ")).join("\n");
        appendBookingAssistantMessage(text, "Βρήκα περισσότερες από μία συνεργαζόμενες επιχειρήσεις. Ποια εννοείς?\n" + choices + "\nΓράψε τον κωδικό ή το όνομα.");
        setPendingBookingBusiness(true);
        setBookingService(text);
        setBookingNeedsServiceDetail(true);
        return;
      }

      const selected = matches[0];
      const normalized = text.toLocaleLowerCase("el-GR");
      const matchedService = findMatchingBusinessService(selected.services, normalized);
      setBookingBusinessRecord(selected);
      setBookingBusiness(selected.businessName + " (" + selected.code + ")");
      setPendingBookingBusiness(false);
      if (matchedService) {
        setBookingService(matchedService);
        setBookingNeedsServiceDetail(false);
        const intakeQuestions = getBookingIntakeQuestions(selected.category, matchedService);
        if (intakeQuestions.length) {
          setBookingIntakeQuestions(intakeQuestions);
          setBookingIntakeAnswers([]);
          setBookingIntakeIndex(0);
          appendBookingAssistantMessage(text, "Βρήκα την " + selected.businessName + ". " + intakeQuestions[0]);
          return;
        }
        appendBookingAssistantMessage(text, "Βρήκα την " + selected.businessName + " με κωδικό " + selected.code + ". Η υπηρεσία είναι " + matchedService + ". Διάλεξε διαθέσιμη ημέρα και ώρα από το ημερολόγιο.");
        setRemoteAvailability({});
        setShowBookingPicker(true);
        setSelectedBookingDate("");
        setSelectedBookingTime("");
        setBookingMonth(new Date(new Date().getFullYear(),new Date().getMonth(),1));
      } else {
        setBookingService("");
        setBookingNeedsServiceDetail(true);
        appendBookingAssistantMessage(text, "Βρήκα την " + selected.businessName + " με κωδικό " + selected.code + ". Ποια ακριβώς υπηρεσία θέλεις να κλείσεις;");
        setPendingBookingService(true);
      }
      return;
    }

    // An explicit booking request without a service must first establish the service.
    if (!skipBookingFlow && bookingIntent && !pendingBookingBusiness && !pendingBookingService) {
      const userMessage = { id:createId(), role:"user", content:text, timestamp:new Date().toISOString(), clientId:currentUser.id };
      const assistantMessage = { id:createId(), role:"assistant", content:"Τι υπηρεσία θέλεις να κλείσεις;", timestamp:new Date().toISOString(), clientId:currentUser.id };
      saveChatHistory([...chatMessages,userMessage,assistantMessage]);
      setPendingBookingService(true);
      return;
    }

    if (!skipBookingFlow && pendingBookingBusiness) {
      let matches = [];
      try { matches = await lookupNelaBusinesses(text); }
      catch (lookupError) { console.error("NELA business lookup:", lookupError); }

      if (!matches.length) {
        appendBookingAssistantMessage(text, "Δεν βρήκα ενεργή συνεργαζόμενη επιχείρηση με αυτά τα στοιχεία. Δοκίμασε με τον τετραψήφιο κωδικό, το όνομα ή την περιοχή της επιχείρησης.");
        return;
      }
      if (matches.length > 1) {
        const choices = matches.map((item) => "• " + item.businessName + " — " + item.code + " — " + [item.area,item.city].filter(Boolean).join(", ")).join("\n");
        appendBookingAssistantMessage(text, "Βρήκα περισσότερες από μία επιχειρήσεις. Ποια εννοείς?\n" + choices + "\nΓράψε τον κωδικό ή το ακριβές όνομα.");
        return;
      }

      const selected = matches[0];
      setBookingBusinessRecord(selected);
      setBookingBusiness(selected.businessName + " (" + selected.code + ")");
      setPendingBookingBusiness(false);
      const matchedService = findMatchingBusinessService(selected.services, bookingService);
      if (matchedService && !bookingNeedsServiceDetail) {
        setBookingService(matchedService);
        const intakeQuestions = getBookingIntakeQuestions(selected.category, matchedService);
        if (intakeQuestions.length) {
          setBookingIntakeQuestions(intakeQuestions);
          setBookingIntakeAnswers([]);
          setBookingIntakeIndex(0);
          appendBookingAssistantMessage(text, intakeQuestions[0]);
          return;
        }
        appendBookingAssistantMessage(text, "Τέλεια! Επιλέχθηκε η " + selected.businessName + " (" + selected.code + ") και η υπηρεσία " + matchedService + ". Διάλεξε ημέρα και ώρα από το ημερολόγιο.");
        setShowBookingPicker(true);
        setRemoteAvailability({});
        setSelectedBookingDate("");
        setSelectedBookingTime("");
        setBookingMonth(new Date(new Date().getFullYear(),new Date().getMonth(),1));
        return;
      }

      const offeredServices = (selected.services || []).length ? "\nΔιαθέσιμες υπηρεσίες: " + selected.services.join(", ") : "";
      appendBookingAssistantMessage(text, "Εντόπισα την " + selected.businessName + ". Ποια ακριβώς υπηρεσία θέλεις;" + offeredServices);
      setPendingBookingService(true);
      return;
    }

    if (!skipBookingFlow && bookingIntakeQuestions.length && bookingIntakeIndex < bookingIntakeQuestions.length) {
      const answers = [...bookingIntakeAnswers, text];
      const nextIndex = bookingIntakeIndex + 1;
      setBookingIntakeAnswers(answers);
      setBookingIntakeIndex(nextIndex);
      if (nextIndex < bookingIntakeQuestions.length) {
        appendBookingAssistantMessage(text, bookingIntakeQuestions[nextIndex]);
      } else {
        appendBookingAssistantMessage(text, "Ευχαριστώ, κατέγραψα τις πληροφορίες για τον/την επαγγελματία. Διάλεξε τώρα ημέρα και ώρα από το ημερολόγιο.");
        setRemoteAvailability({});
        setShowBookingPicker(true);
        setSelectedBookingDate("");
        setSelectedBookingTime("");
        setBookingMonth(new Date(new Date().getFullYear(),new Date().getMonth(),1));
      }
      return;
    }

    if (!skipBookingFlow && pendingBookingService) {
      let selected = bookingBusinessRecord;
      if (!selected?.id) {
        let matches = [];
        try { matches = await lookupNelaBusinesses(text); }
        catch (lookupError) { console.error("NELA service lookup:", lookupError); }
        if (!matches.length) {
          setBookingService(text);
          setPendingBookingService(false);
          setPendingBookingBusiness(true);
          appendBookingAssistantMessage(text, "Δεν βρήκα ενεργή συνεργαζόμενη επιχείρηση που να αντιστοιχεί σε αυτή την υπηρεσία. Σε ποια επιχείρηση θέλεις να κλείσεις ραντεβού; Μπορείς να γράψεις κωδικό, όνομα ή περιοχή.");
          return;
        }
        if (matches.length > 1) {
          setBookingService(text);
          setPendingBookingBusiness(true);
          setPendingBookingService(false);
          appendBookingAssistantMessage(text, "Βρήκα περισσότερες από μία επιχειρήσεις που ταιριάζουν. Γράψε τον κωδικό ή το όνομα της επιχείρησης που προτιμάς.");
          return;
        }
        selected = matches[0];
        setBookingBusinessRecord(selected);
        setBookingBusiness(selected.businessName + " (" + selected.code + ")");
      }

      const normalizedService = text.toLocaleLowerCase("el-GR");
      const matchedService = findMatchingBusinessService(selected.services, normalizedService);
      if (!matchedService) {
        const choices = (selected.services || []).filter(item => typeof item === "string" || item?.active !== false).map(item => typeof item === "string" ? item : item?.name).filter(Boolean).join(", ");
        appendBookingAssistantMessage(text, choices
          ? "Δεν κατάφερα να αντιστοιχίσω με σιγουριά αυτό που ζήτησες. Οι διαθέσιμες υπηρεσίες είναι: " + choices + ". Ποια προτιμάς;"
          : "Η επιχείρηση δεν έχει καταχωρίσει ακόμη ενεργές υπηρεσίες για online κράτηση. Θα χρειαστεί να τις προσθέσει από τον επαγγελματικό λογαριασμό της.");
        setPendingBookingService(true);
        return;
      }

      setBookingService(matchedService);
      setBookingNeedsServiceDetail(false);
      setPendingBookingService(false);
      const intakeQuestions = getBookingIntakeQuestions(selected.category, matchedService);
      if (intakeQuestions.length) {
        setBookingService(matchedService);
        setBookingIntakeQuestions(intakeQuestions);
        setBookingIntakeAnswers([]);
        setBookingIntakeIndex(0);
        appendBookingAssistantMessage(text, intakeQuestions[0]);
        return;
      }
      appendBookingAssistantMessage(text, "Τέλεια! Επιλέχθηκε η " + selected.businessName + " (" + selected.code + ") και η υπηρεσία " + matchedService + ". Διάλεξε τώρα ημέρα και ώρα από το ημερολόγιο.");
      setShowBookingPicker(true);
      setRemoteAvailability({});
      setSelectedBookingDate("");
      setSelectedBookingTime("");
      setBookingMonth(new Date(new Date().getFullYear(),new Date().getMonth(),1));
      return;
    }

    const userMessage = {
      id: createId(),
      role: "user",
      content: text,
      timestamp: new Date().toISOString(),
      clientId: currentUser.id,
    };

    const updatedHistory = [...chatMessages, userMessage];

    setChatMessages(updatedHistory);
    saveChatHistory(updatedHistory);

    setChatLoading(true);

    try {
      if (!API_URL) {
        throw new Error("NELA AI server is not configured. Set VITE_API_URL in the frontend environment.");
      }

      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: text,
          clientId: currentUser.id,
          customer: {
            id: currentUser.id,
            name: getClientName(currentUser),
            firstName: currentUser.firstName || getClientName(currentUser).split(" ")[0],
            lastName: currentUser.lastName || getClientName(currentUser).split(" ").slice(1).join(" "),
            email: currentUser.email,
            phone: currentUser.phone || currentUser.mobile || currentUser.telephone || "",
          },
          business: bookingBusinessRecord ? {
            code: bookingBusinessRecord.code,
            publicCode: bookingBusinessRecord.code,
            businessName: bookingBusinessRecord.businessName,
            services: bookingBusinessRecord.serviceDetails || [],
            openingHours: bookingBusinessRecord.openingHours || {},
          } : null,
          memory: clientMemory,
          history: updatedHistory.slice(-20),
        }),
      });

      if (!response.ok) {
        throw new Error("Server error: " + response.status);
      }

      const data = await response.json();

      const reply =
        data.answer ||
        data.reply ||
        data.message ||
        data.response ||
        data.output_text ||
        "I am here to help you.";

      const assistantMessage = {
        id: createId(),
        role: "assistant",
        content:
          typeof reply === "string"
            ? reply
            : JSON.stringify(reply),
        timestamp: new Date().toISOString(),
        clientId: currentUser.id,
      };

      const finalHistory = [
        ...updatedHistory,
        assistantMessage,
      ];

      saveChatHistory(finalHistory);

      if (data.memory || data.clientMemory) {
        saveMemory(data.memory || data.clientMemory);
      }

      processAIAppointment(data);
    } catch (err) {
      console.error("NELA chat error:", err);

      const errorMessage = {
        id: createId(),
        role: "assistant",
        content:
          "Δεν μπορώ να συνδεθώ αυτή τη στιγμή. Παρακαλώ δοκίμασε ξανά σε λίγο.",
        timestamp: new Date().toISOString(),
        clientId: currentUser.id,
      };

      const finalHistory = [
        ...updatedHistory,
        errorMessage,
      ];

      saveChatHistory(finalHistory);
    } finally {
      setChatLoading(false);
      window.setTimeout(() => chatInputRef.current?.focus(), 0);
    }
  };

  const clearChat = () => {
    const confirmed = window.confirm(
      "Do you want to clear this conversation?"
    );

    if (!confirmed) return;

    saveChatHistory([]);
  };

  /* =======================================================
     MENU NAVIGATION
  ======================================================= */

  const openAccountSection = (section) => {
    setAccountSection(section);
    setMenuOpen(false);
    setMode("account");
  };

  const openAppointments = (filter) => {
    setAppointmentFilter(filter);
    setAccountSection("appointments");
    setMenuOpen(false);
    setMode("account");
  };

  /* =======================================================
     UI STYLES
  ======================================================= */

  const panelStyle = {
    width: "100%",
    maxWidth: "950px",
    padding: "30px",
    border: "1px solid var(--border)",
    borderRadius: "25px",
    background: "var(--surface)",
    backdropFilter: "blur(22px)",
    boxShadow: "0 20px 70px rgba(0,0,0,0.4)",
  };

  const actionButton = {
    border: "1px solid var(--gold)",
    borderRadius: "30px",
    padding: "10px 18px",
    color: "var(--gold-light)",
    background: "rgba(0,0,0,0.15)",
    cursor: "pointer",
    fontSize: "11px",
  };

  const sectionTitle = {
    color: "var(--gold-light)",
    fontFamily: '"Cormorant Garamond", serif',
    fontSize: "30px",
    fontWeight: 500,
    margin: "0 0 8px",
  };

  const mutedText = {
    color: "var(--muted)",
    fontSize: "12px",
  };

  const visibleAppointments =
    appointmentFilter === "upcoming"
      ? upcomingAppointments
      : previousAppointments;

  const menuButtonStyle = {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: "13px",
    padding: "14px 15px",
    border: "none",
    borderRadius: "11px",
    background: "transparent",
    color: "#e9dcc0",
    textAlign: "left",
    fontSize: "12px",
    cursor: "pointer",
    transition: "background 0.2s ease",
  };

  const menuDivider = {
    height: "1px",
    background: "rgba(201,164,95,0.18)",
    margin: "9px 0",
  };

  /* =======================================================
     MAIN RENDER
  ======================================================= */

  return (
    <main className={"nela-page theme-" + theme}>
      <div className="nela-brand-watermark" aria-hidden="true">
        <img src={NELA_LOGO_DATA} alt="" />
      </div>
      {/* HEADER */}

      <header className="nela-header">
        <button
          className="nela-brand"
          onClick={() => changeMode("home")}
        >
          <span className="nela-monogram" aria-label="NELA"><img src={NELA_MARK_DATA} alt="" /></span>
        </button>

        <nav className="nela-navigation">
          {mode === "home" && <>
            
            <button type="button" className="nela-nav-link" onClick={() => document.getElementById("nela-how")?.scrollIntoView({ behavior: "smooth" })}>HOW IT WORKS</button>
            <button type="button" className="nela-nav-link" onClick={() => document.getElementById("nela-pricing")?.scrollIntoView({ behavior: "smooth" })}>PRICING</button>
            <button type="button" className="nela-nav-login" onClick={() => changeMode("login")}>LOG IN</button>
          </>}
          <button type="button" className="nela-theme-button" onClick={() => setTheme((current) => current === "dark" ? "light" : "dark")} aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} title={theme === "dark" ? "Light theme" : "Dark theme"}>{theme === "dark" ? "☀" : "☾"}</button>


          {currentUser && mode !== "home" && (
            <button
              style={actionButton}
              onClick={() => changeMode("chat")}
            >
              NELA CHAT
            </button>
          )}

          {/* Show the customer account shortcut only inside the signed-in chat,
              never on the public landing or login screens. */}
          {mode === "chat" && currentUser?.id && (
            <button
              style={actionButton}
              onClick={() => changeMode("account")}
            >
              MY ACCOUNT
            </button>
          )}

          {currentUser && (
            <button
              style={actionButton}
              onClick={logout}
            >
              LOG OUT
            </button>
          )}

          {!currentUser && (
            <button
              className="nela-business-button"
              onClick={() => changeMode("business-home")}
            >
              FOR BUSINESS
            </button>
          )}
        </nav>
      </header>

      {/* MAIN CONTENT */}

      <section className="nela-main">
        {/* HOME */}

        {mode === "home" && (
          <div className="nela-home-content">
            <div className="nela-hero">
              <div className="nela-hero-kicker"><span /> YOUR EVERYDAY, REIMAGINED</div>
              <div className="nela-emblem"><img src={NELA_MARK_DATA} alt="NELA monogram" /></div>
              <h1>NELA</h1>
              <p className="nela-tagline">Your time. Your plans. <em>One intelligent place.</em></p>
              <p className="nela-description">
                Meet the smarter way to find trusted professionals and book the services you need.
                <br className="desktop-break" /> One simple conversation takes care of the details.
              </p>
              <div className="nela-hero-actions">
                <button className="nela-primary-button" onClick={() => changeMode("register")}>Get started <span>↗</span></button>
                <button className="nela-secondary-button" onClick={() => changeMode("business-home")}>For businesses <span>→</span></button>
              </div>
              <p className="nela-login-prompt">Already have an account; <button onClick={() => changeMode("login")}>Σύνδεση</button></p>
              <div className="nela-trust"><span>✦</span> LESS SEARCHING&nbsp; · &nbsp;MORE LIVING&nbsp; · &nbsp;SMARTER BOOKINGS</div>
              <button className="nela-scroll-cue" onClick={() => document.getElementById("nela-features")?.scrollIntoView({ behavior: "smooth" })}>DISCOVER NELA <span>↓</span></button>
            </div>

            <section className="nela-section nela-feature-section" id="nela-features">
              <div className="nela-section-heading">
                <span className="nela-section-kicker">A BETTER WAY TO GET THINGS DONE</span>
                <h2>Everything you need.<br /><em>Nothing you don't.</em></h2>
                <p>From the first question to the confirmed appointment, NELA keeps the experience clear, personal and effortless.</p>
              </div>
              <div className="nela-feature-grid">
                <article className="nela-feature-card"><span className="nela-feature-number">01</span><div className="nela-feature-icon">⌕</div><h3>Find your people</h3><p>Discover nearby professionals and services that match what you are looking for.</p><small>DISCOVER WITH CONFIDENCE</small></article>
                <article className="nela-feature-card featured"><span className="nela-feature-number">02</span><div className="nela-feature-icon">✧</div><h3>Talk naturally</h3><p>Tell NELA what you need in your own words. No complicated forms or endless searching.</p><small>AI-POWERED ASSISTANCE</small></article>
                <article className="nela-feature-card"><span className="nela-feature-number">03</span><div className="nela-feature-icon">◷</div><h3>Book in moments</h3><p>Choose a service, find a suitable time and keep your appointments organised.</p><small>YOUR TIME, RESPECTED</small></article>
              </div>
            </section>

            <section className="nela-showcase-section">
              <div className="nela-showcase-copy">
                <span className="nela-section-kicker">MEET YOUR NEW ASSISTANT</span>
                <h2>Just say what<br />you <em>need.</em></h2>
                <p>No more switching between tabs, calling around or repeating the same details. Start with a simple message and let NELA guide the next step.</p>
                <button className="nela-text-link" onClick={() => changeMode(currentUser ? "chat" : "register")}>Experience NELA <span>↗</span></button>
              </div>
              <div className="nela-chat-preview" aria-label="Illustrative NELA conversation preview">
                <div className="nela-preview-top"><span className="nela-preview-avatar"><img src={NELA_MARK_DATA} alt="" /></span><div><b>NELA assistant</b><small><i /> ONLINE · ΕΤΟΙΜΗ ΝΑ ΒΟΗΘΗΣΕΙ</small></div><span className="nela-preview-dots">•••</span></div>
                <div className="nela-preview-body">
                  <div className="nela-preview-date">ΣΗΜΕΡΑ · 10:42</div>
                  <div className="nela-preview-message assistant">Γεια σου! Τι θα ήθελες να οργανώσουμε σήμερα;</div>
                  <div className="nela-preview-message customer">Θα ήθελα κούρεμα αυτή την εβδομάδα, κάπου κοντά μου.</div>
                  <div className="nela-preview-message assistant">Φυσικά! Μπορώ να βρω κουρεία κοντά σου και να ελέγξω διαθέσιμες ώρες.</div>
                  <div className="nela-preview-result"><span>✦</span><div><b>Το επόμενο βήμα, απλά.</b><small>Αναζήτηση · Σύγκριση · Ραντεβού</small></div><span className="nela-preview-arrow">↗</span></div>
                </div>
                <div className="nela-preview-input">Γράψε ένα μήνυμα… <span>↑</span></div>
                <div className="nela-preview-caption">ΜΙΑ ΜΙΚΡΗ ΓΕΥΣΗ ΑΠΟ ΤΗ NELA</div>
              </div>
            </section>

            <section className="nela-section nela-categories-section">
              <div className="nela-section-heading">
                <span className="nela-section-kicker">ONE PLACE. MANY POSSIBILITIES.</span>
                <h2>Whatever life <em>calls for.</em></h2>
                <p>From everyday appointments to the professionals you rely on, NELA is designed to make access simpler.</p>
              </div>
              <div className="nela-category-grid">
                {[
                  ["✂","Beauty & hair","Salons, barbershops and nail studios"],
                  ["＋","Health & care","Doctors, dentists and clinics"],
                  ["⌂","Professional services","Accountants and consultants"],
                  ["◉","Wellness & fitness","Personal care and training"]
                ].map(([icon,title,description]) => <article className="nela-category-card" key={title}><span>{icon}</span><div><b>{title}</b><small>{description}</small></div><i>↗</i></article>)}
              </div>
            </section>

            <section className="nela-section nela-how-section" id="nela-how">
              <div className="nela-section-heading">
                <span className="nela-section-kicker">THREE STEPS. ONE SMOOTH EXPERIENCE.</span>
                <h2>Simple by <em>design.</em></h2>
              </div>
              <div className="nela-steps">
                <article><span>01</span><div><h3>Tell us what you need</h3><p>Describe the service, professional or appointment you have in mind.</p></div></article>
                <article><span>02</span><div><h3>Explore the right options</h3><p>NELA helps you move from your request to a suitable service and time.</p></div></article>
                <article><span>03</span><div><h3>You're all set</h3><p>Confirm your details and keep your bookings together in your account.</p></div></article>
              </div>
            </section>

            <section className="nela-pricing-section" id="nela-pricing">
              <div className="nela-pricing-copy"><span className="nela-section-kicker">FOR BUSINESS ΜΕ ΦΙΛΟΔΟΞΙΑ</span><h2>Your business,<br /><em>always in reach.</em></h2><p>Give customers a simpler way to discover your services, ask questions and request appointments — while you stay focused on your work.</p><button className="nela-secondary-button" onClick={() => changeMode("business-home")}>Explore the business workspace <span>→</span></button></div>
              <div className="nela-price-card"><span className="nela-price-label">NELA FOR BUSINESS</span><div className="nela-price">€19<span>.99</span><small> / month</small></div><p>Everything you need to start delivering a smarter booking experience.</p><ul><li>AI-assisted customer conversations</li><li>Appointment and calendar management</li><li>Customer directory and booking history</li><li>Service and business profile settings</li><li>Business overview and insights</li></ul><button className="nela-primary-button" onClick={() => changeMode("business-register")}>Get started <span>↗</span></button><small className="nela-price-note">Simple pricing. No complicated setup.</small></div>
            </section>

            <section className="nela-final-cta">
              <span className="nela-section-kicker">MAKE ROOM FOR WHAT MATTERS</span>
              <h2>Life moves fast.<br /><em>Booking should too.</em></h2>
              <button className="nela-primary-button" onClick={() => changeMode("register")}>Start with NELA <span>↗</span></button>
            </section>
          </div>
        )}

        {/* CUSTOMER REGISTER */}

        {mode === "register" && (
          <div className="nela-card">
            <button
              className="nela-back"
              onClick={() => changeMode("home")}
            >
              ← Back
            </button>

            <div className="nela-card-heading">
              <span className="nela-small-emblem">✦</span>
              <h2>Create your account</h2>
              <p>Start booking smarter with NELA.</p>
            </div>

            <form onSubmit={registerCustomer}>
              <Field
                label="Full Name"
                name="name"
                value={customer.name}
                onChange={updateCustomer}
                placeholder="Your full name"
                autoComplete="name"
              />

              <Field
                label="Email Address"
                name="email"
                type="email"
                value={customer.email}
                onChange={updateCustomer}
                placeholder="you@example.com"
                autoComplete="email"
              />

              <Field
                label="Password"
                name="password"
                type="password"
                value={customer.password}
                onChange={updateCustomer}
                placeholder="At least 10 characters"
                autoComplete="new-password"
              />

              <Field
                label="Confirm Password"
                name="confirmPassword"
                type="password"
                value={customer.confirmPassword}
                onChange={updateCustomer}
                placeholder="Repeat your password"
                autoComplete="new-password"
              />

              <button className="nela-primary-button nela-submit">
                Create Account
              </button>
            </form>

            <p className="nela-switch">
              Already have an account?{" "}
              <button onClick={() => changeMode("login")}>
                Log in
              </button>
            </p>
          </div>
        )}

        {/* CUSTOMER LOGIN */}

        {mode === "login" && (
          <div className="nela-card nela-small-card">
            <button
              className="nela-back"
              onClick={() => changeMode("home")}
            >
              ← Back
            </button>

            <div className="nela-card-heading">
              <span className="nela-small-emblem">✦</span>
              <h2>Welcome back</h2>
              <p>Log in to your NELA account.</p>
            </div>

            <form onSubmit={loginCustomer}>
              <Field
                label="Email Address"
                name="email"
                type="email"
                value={login.email}
                onChange={updateLogin}
                placeholder="you@example.com"
                autoComplete="email"
              />

              <Field
                label="Password"
                name="password"
                type="password"
                value={login.password}
                onChange={updateLogin}
                placeholder="Your password"
                autoComplete="current-password"
              />

              <button className="nela-primary-button nela-submit">
                Log In
              </button>
            </form>

            <p className="nela-switch">
              <button type="button" onClick={()=>{setRecoveryAccountType("customer");setRecoveryEmail(login.email);setMode("forgot-password");}}>Forgot password?</button>
              {" · "}Don't have an account?{" "}
              <button onClick={() => changeMode("register")}>Create one</button>
            </p>
          </div>
        )}

        {mode === "forgot-password" && (
          <div className="nela-card nela-small-card">
            <button className="nela-back" onClick={()=>changeMode(recoveryAccountType==="business"?"business-login":"login")}>← Back</button>
            <div className="nela-card-heading"><span className="nela-small-emblem">✦</span><h2>Reset password</h2><p>We will email you a secure, time-limited reset link.</p></div>
            <form onSubmit={requestPasswordReset}>
              <Field label="Email Address" name="recoveryEmail" type="email" value={recoveryEmail} onChange={e=>setRecoveryEmail(e.target.value)} placeholder="you@example.com"/>
              <button className="nela-primary-button nela-submit">Send reset link</button>
            </form>
          </div>
        )}
        {mode === "reset-password" && (
          <div className="nela-card nela-small-card">
            <div className="nela-card-heading"><span className="nela-small-emblem">✦</span><h2>Choose a new password</h2><p>Use at least 10 characters.</p></div>
            <form onSubmit={submitNewPassword}>
              <Field label="New Password" name="resetPassword" type="password" value={resetPassword} onChange={e=>setResetPassword(e.target.value)} placeholder="At least 10 characters"/>
              <Field label="Confirm Password" name="resetPasswordConfirm" type="password" value={resetPasswordConfirm} onChange={e=>setResetPasswordConfirm(e.target.value)} placeholder="Repeat new password"/>
              <button className="nela-primary-button nela-submit">Update password</button>
            </form>
          </div>
        )}

        {/* BUSINESS WORKSPACE OVERVIEW */}
        {mode === "business-home" && (
          <div className="nela-business-page">
            <section className="nela-business-hero">
              <button className="nela-back" onClick={() => changeMode("home")}>← Back to NELA</button>
              <span className="nela-section-kicker">NELA FOR BUSINESS · BUSINESS MANAGEMENT, REIMAGINED</span>
              <h1>Run your business.<br /><em>Not your admin.</em></h1>
              <p className="nela-business-lead">A smarter front desk for modern service businesses. Let NELA support customer conversations, organise appointment requests and give you a clearer view of daily operations — all in one professional workspace.</p>
              <div className="nela-business-actions">
                <button className="nela-primary-button" onClick={() => changeMode("business-register")}>Create your business account <span>↗</span></button>
                <button className="nela-secondary-button" onClick={() => changeMode("business-login")}>Sign in to your workspace <span>→</span></button>
              </div>
              <div className="nela-business-proof"><span>✦</span> ONE WORKSPACE <i /> SMARTER BOOKINGS <i /> MORE CONTROL</div>
            </section>
            <section className="nela-business-intro">
              <div><span className="nela-section-kicker">BUILT AROUND YOUR WORKDAY</span><h2>More clarity.<br /><em>Less busywork.</em></h2></div>
              <p>Running a service business means balancing customers, appointments, schedules and constant questions. NELA brings these everyday tasks into a single, structured workspace, helping you stay organised while giving customers a more consistent experience.</p>
            </section>
            <section className="nela-business-feature-grid">
              <article><span>01 · CUSTOMER EXPERIENCE</span><b>AI-assisted conversations</b><p>Help customers ask questions, understand your services and move towards an appointment through a natural chat experience.</p><small>Clear communication · Consistent information · Less repetitive admin</small></article>
              <article><span>02 · DAILY OPERATIONS</span><b>Appointment control</b><p>Keep upcoming bookings, appointment details and schedule information organised, so you can see what needs attention.</p><small>Booking overview · Calendar visibility · Status tracking</small></article>
              <article><span>03 · CUSTOMER RELATIONSHIPS</span><b>Customer directory</b><p>Keep customer details and available booking history together, making it easier to understand previous interactions.</p><small>Customer records · Contact details · Booking history</small></article>
              <article><span>04 · SERVICE MANAGEMENT</span><b>Your services, your rules</b><p>Present your business clearly by managing service names, descriptions, prices, durations and business information.</p><small>Service catalogue · Pricing details · Business profile</small></article>
              <article><span>05 · BUSINESS PERFORMANCE</span><b>Useful operational insights</b><p>Review the information recorded in your workspace, including booking activity, customer volume and estimated revenue.</p><small>Booking summaries · Activity indicators · Performance overview</small></article>
              <article><span>06 · WORKSPACE SETTINGS</span><b>Configured around your business</b><p>Maintain key business details and opening hours so your workspace reflects how your team actually operates.</p><small>Business details · Opening hours · Workspace preferences</small></article>
            </section>
            <section className="nela-business-process">
              <div className="nela-business-process-heading"><span className="nela-section-kicker">A CLEARER WAY TO WORK</span><h2>From first message<br /><em>to organised day.</em></h2></div>
              <div className="nela-business-steps">
                <article><span>01</span><div><b>Set up your business</b><p>Add your business details, services, prices and opening hours.</p></div></article>
                <article><span>02</span><div><b>Let customers connect</b><p>Give customers a simple way to ask about your services and request appointments.</p></div></article>
                <article><span>03</span><div><b>Manage everything centrally</b><p>Review bookings, customer information and business activity from your workspace.</p></div></article>
              </div>
            </section>
            <section className="nela-business-price">
              <div><span className="nela-section-kicker">STRAIGHTFORWARD MONTHLY PRICING</span><h2>Professional tools.<br /><em>One simple plan.</em></h2><p>Start with the essential workspace for managing customer conversations, appointments and business information.</p></div>
              <div className="nela-business-price-card"><span>NELA FOR BUSINESS</span><strong>€19.99 <small>/ month</small></strong><p>One clear monthly price.</p><ul><li>AI-assisted customer conversations</li><li>Appointment and calendar management</li><li>Customer directory and booking history</li><li>Service and business profile settings</li><li>Business overview and insights</li></ul><button className="nela-primary-button" onClick={() => changeMode("business-register")}>Get started <span>↗</span></button><button className="nela-business-login-link" onClick={() => changeMode("business-login")}>Already registered? Sign in</button></div>
            </section>
            <section className="nela-business-bottom"><span className="nela-section-kicker">YOUR BUSINESS DESERVES A BETTER WORKFLOW</span><h2>Make every day<br /><em>easier to manage.</em></h2><button className="nela-primary-button" onClick={() => changeMode("business-register")}>Create your business account <span>↗</span></button></section>
          </div>
        )}

        {/* BUSINESS LOGIN */}

        {mode === "business-login" && (
          <div className="nela-card nela-small-card">
            <button
              className="nela-back"
              onClick={() => changeMode("home")}
            >
              ← Back
            </button>

            <div className="nela-card-heading">
              <span className="nela-small-emblem">✦</span>
              <h2>Business Portal</h2>
              <p>Manage your business with NELA.</p>
            </div>

            <form onSubmit={loginBusiness}>
              <Field
                label="Business Email"
                name="email"
                type="email"
                value={login.email}
                onChange={updateLogin}
                placeholder="business@example.com"
              />

              <Field
                label="Password"
                name="password"
                type="password"
                value={login.password}
                onChange={updateLogin}
                placeholder="Your password"
              />

              <button className="nela-primary-button nela-submit">
                Access Business Portal
              </button>
            </form>

            <p className="nela-switch">
              <button type="button" onClick={()=>{setRecoveryAccountType("business");setRecoveryEmail(login.email);setMode("forgot-password");}}>Forgot password?</button>
              {" · "}New to NELA Business?{" "}
              <button onClick={() => changeMode("business-register")}>Create Business Account</button>
            </p>
          </div>
        )}

        {/* BUSINESS REGISTER */}

        {mode === "business-register" && (
          <div className="nela-card nela-business-card">
            <button
              className="nela-back"
              onClick={() => changeMode("business-home")}
            >
              ← Back to Business Login
            </button>

            <div className="nela-card-heading">
              <span className="nela-small-emblem">✦</span>
              <h2>Join NELA Business</h2>
              <p>Create an account for your business.</p>
            </div>

            <form onSubmit={registerBusiness}>
              <Field
                label="Business Name"
                name="businessName"
                value={business.businessName}
                onChange={updateBusiness}
                placeholder="Your business name"
              />

              <Field
                label="Owner's Full Name"
                name="ownerName"
                value={business.ownerName}
                onChange={updateBusiness}
                placeholder="Full name"
              />

              <Field
                label="Business Email"
                name="email"
                type="email"
                value={business.email}
                onChange={updateBusiness}
                placeholder="business@example.com"
              />

              <Field
                label="Phone Number (optional)"
                name="phone"
                type="tel"
                value={business.phone}
                onChange={updateBusiness}
                placeholder="+30 690 000 0000"
                required={false}
              />

              <Field
                label="Greek VAT Number (ΑΦΜ)"
                name="taxId"
                value={business.taxId}
                onChange={(event) => setBusiness((previous) => ({ ...previous, taxId: event.target.value.replace(/\D/g, "").slice(0, 9) }))}
                placeholder="9 digits"
                type="text"
              />

              <Field
                label="Business Category"
                name="category"
                value={business.category}
                onChange={updateBusiness}
                options={categories}
              />

              <Field
                label="Street Address"
                name="address"
                value={business.address}
                onChange={updateBusiness}
                placeholder="Street, number, floor (optional)"
                required={false}
              />

              <Field
                label="Area / Neighborhood"
                name="area"
                value={business.area}
                onChange={updateBusiness}
                placeholder="e.g. Tavros (optional)"
                required={false}
              />

              <Field
                label="City"
                name="city"
                value={business.city}
                onChange={updateBusiness}
                placeholder="e.g. Athens (optional)"
                required={false}
              />

              <Field
                label="Postal Code"
                name="postalCode"
                value={business.postalCode}
                onChange={updateBusiness}
                placeholder="Postal code (optional)"
                required={false}
              />

              <Field
                label="Website (optional)"
                name="website"
                type="url"
                value={business.website}
                onChange={updateBusiness}
                placeholder="https://example.com (optional)"
                required={false}
              />

              <Field
                label="Business Description (optional)"
                name="description"
                value={business.description}
                onChange={updateBusiness}
                placeholder="Describe your business and what makes it unique (optional)"
                required={false}
              />

              <Field
                label="Services (optional — separate with commas)"
                name="services"
                value={business.services}
                onChange={updateBusiness}
                placeholder="e.g. Men's haircut, beard trim, styling"
                required={false}
              />

              <Field
                label="Number of Employees"
                name="employeeCount"
                type="number"
                value={business.employeeCount}
                onChange={updateBusiness}
                placeholder="Optional"
                required={false}
              />

              <Field
                label="Staff members (optional — separate names with commas)"
                name="staffNames"
                value={business.staffNames}
                onChange={updateBusiness}
                placeholder="e.g. George, Jenny"
                required={false}
              />

              <Field
                label="Password"
                name="password"
                type="password"
                value={business.password}
                onChange={updateBusiness}
                placeholder="At least 10 characters"
              />

              <Field
                label="Confirm Password"
                name="confirmPassword"
                type="password"
                value={business.confirmPassword}
                onChange={updateBusiness}
                placeholder="Repeat your password"
              />

              <button className="nela-primary-button nela-submit">
                Create Business Account
              </button>
            </form>

            <p className="nela-security-note">
              Business profiles are saved as pending until the NELA team verifies and activates the business.
            </p>
          </div>
        )}

        {/* CUSTOMER ACCOUNT */}

        {mode === "account" && currentUser && (
          <div style={panelStyle}>
            <button
              className="nela-back"
              onClick={() => changeMode("chat")}
            >
              ← Back to NELA
            </button>

            <div className="nela-card-heading">
              <span className="nela-small-emblem">✦</span>
              <h2>My Account</h2>
              <p>Your personal NELA dashboard.</p>
            </div>

            {/* PROFILE SUMMARY */}

            <div
              style={{
                padding: "22px",
                borderRadius: "18px",
                border: "1px solid var(--border)",
                marginBottom: "25px",
              }}
            >
              <h3 style={sectionTitle}>
                {getClientName(currentUser)}
              </h3>

              <p style={mutedText}>
                {currentUser.email}
              </p>

              <p style={mutedText}>
                Member since{" "}
                {currentUser.createdAt
                  ? new Date(currentUser.createdAt).toLocaleDateString()
                  : "NELA member"}
              </p>
            </div>

            {/* ACCOUNT NAVIGATION */}

            <div
              style={{
                display: "flex",
                gap: "10px",
                flexWrap: "wrap",
                marginBottom: "25px",
              }}
            >
              <button
                style={actionButton}
                onClick={() => openAppointments("upcoming")}
              >
                Upcoming Appointments
              </button>

              <button
                style={actionButton}
                onClick={() => openAppointments("previous")}
              >
                Previous Appointments
              </button>

              <button
                style={actionButton}
                onClick={() => setAccountSection("profile")}
              >
                Profile
              </button>

              <button
                style={actionButton}
                onClick={() => setAccountSection("memory")}
              >
                NELA Memory
              </button>

              <button
                style={actionButton}
                onClick={() => setAccountSection("history")}
              >
                Chat History
              </button>

              <button
                style={actionButton}
                onClick={() => changeMode("chat")}
              >
                NELA Chat
              </button>
            </div>

            {/* PROFILE */}

            {accountSection === "profile" && (
              <div>
                <h3 style={sectionTitle}>Profile Information</h3>

                <p style={mutedText}>
                  Name: {getClientName(currentUser)}
                </p>

                <p style={mutedText}>
                  Email: {currentUser.email}
                </p>

                <p style={mutedText}>
                  Your personal information is stored with your
                  current browser account.
                </p>
              </div>
            )}

            {/* MEMORY */}

            {accountSection === "memory" && (
              <div>
                <h3 style={sectionTitle}>NELA Memory</h3>

                <p style={mutedText}>
                  Information NELA has saved about you.
                </p>

                {Object.keys(clientMemory || {}).length === 0 ? (
                  <p style={mutedText}>
                    NELA has not saved any personal preferences yet.
                    As you use the assistant, supported memory
                    information may appear here.
                  </p>
                ) : (
                  <pre
                    style={{
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                      color: "var(--text)",
                      background: "rgba(0,0,0,0.15)",
                      padding: "18px",
                      borderRadius: "14px",
                      fontSize: "12px",
                      lineHeight: 1.7,
                    }}
                  >
                    {JSON.stringify(clientMemory, null, 2)}
                  </pre>
                )}
              </div>
            )}

            {/* CHAT HISTORY */}

            {accountSection === "history" && (
              <div>
                <h3 style={sectionTitle}>Conversation History</h3>

                <p style={mutedText}>
                  Your saved conversations with NELA.
                </p>

                {chatMessages.length === 0 ? (
                  <p style={mutedText}>
                    No conversation history yet.
                  </p>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gap: "12px",
                      marginTop: "18px",
                    }}
                  >
                    {chatMessages.map((item) => (
                      <div
                        key={item.id || String(item.timestamp) + item.role}
                        style={{
                          padding: "15px",
                          borderRadius: "13px",
                          border: "1px solid var(--border)",
                          background: "rgba(0,0,0,0.12)",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: "10px",
                            flexWrap: "wrap",
                            marginBottom: "8px",
                          }}
                        >
                          <strong
                            style={{
                              color:
                                item.role === "user"
                                  ? "#78b8ff"
                                  : "var(--gold-light)",
                              fontSize: "11px",
                            }}
                          >
                            {item.role === "user" ? "YOU" : "NELA"}
                          </strong>

                          <span style={mutedText}>
                            {item.timestamp
                              ? new Date(
                                  item.timestamp
                                ).toLocaleString()
                              : ""}
                          </span>
                        </div>

                        <p
                          style={{
                            color: "var(--text)",
                            fontSize: "12px",
                            lineHeight: 1.7,
                            whiteSpace: "pre-wrap",
                            overflowWrap: "anywhere",
                            margin: 0,
                          }}
                        >
                          {item.content || item.message || ""}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* APPOINTMENTS */}

            {accountSection === "appointments" && (
              <div>
                <h3 style={sectionTitle}>
                  {appointmentFilter === "upcoming"
                    ? "Upcoming Appointments"
                    : "Previous Appointments"}
                </h3>

                {visibleAppointments.length === 0 ? (
                  <p style={mutedText}>
                    No appointments found.
                  </p>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gap: "13px",
                      marginTop: "20px",
                    }}
                  >
                    {visibleAppointments.map((appointment) => (
                      <div
                        key={appointment.id}
                        style={{
                          padding: "20px",
                          borderRadius: "16px",
                          border: "1px solid var(--border)",
                          background: "rgba(0,0,0,0.12)",
                        }}
                      >
                        <h3 style={sectionTitle}>
                          {appointment.businessName ||
                            appointment.business ||
                            appointment.service ||
                            "Appointment"}
                        </h3>

                        <p style={mutedText}>
                          Service:{" "}
                          {appointment.service ||
                            appointment.serviceName ||
                            "Not specified"}
                        </p>

                        <p style={mutedText}>
                          Date:{" "}
                          {appointment.date ||
                            appointment.datetime ||
                            "Not specified"}
                        </p>

                        <p style={mutedText}>
                          Time:{" "}
                          {appointment.time || "Not specified"}
                        </p>

                        <p style={mutedText}>
                          Status:{" "}
                          {appointment.status || "Pending"}
                        </p>

                        {String(
                          appointment.status || ""
                        ).toLowerCase() !== "cancelled" &&
                          String(
                            appointment.status || ""
                          ).toLowerCase() !== "completed" &&
                          getAppointmentDate(appointment) >=
                            new Date() && (
                            <button
                              style={{
                                ...actionButton,
                                color: "#e8aaaa",
                                borderColor:
                                  "rgba(220,100,100,0.5)",
                                marginTop: "10px",
                              }}
                              onClick={() =>
                                cancelAppointment(appointment.id)
                              }
                            >
                              Cancel Appointment
                            </button>
                          )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div style={{ marginTop: "30px" }}>
              <button
                className="nela-primary-button"
                onClick={logout}
              >
                Log Out
              </button>
            </div>
          </div>
        )}

        {/* NELA CHAT */}

        {mode === "chat" && currentUser && (
          <div
            className={"nela-chat-panel" + (theme === "light" ? " theme-light-chat" : "")}
            style={{
              width: "100%",
              maxWidth: "950px",
              height: "min(720px, 80vh)",
              minHeight: "500px",
              display: "flex",
              flexDirection: "column",
              position: "relative",
              overflow: "visible",
              borderRadius: "22px",
              border: "1px solid rgba(201,164,95,0.30)",
              background: "linear-gradient(145deg,#17110b 0%,#0c0906 58%,#080604 100%)",
              boxShadow: "0 28px 85px rgba(0,0,0,0.58), inset 0 1px rgba(255,255,255,0.025)",
            }}
          >
            <span className="nela-chat-watermark" aria-hidden="true"><img src={NELA_LOGO_DATA} alt="" /></span>
            {/* CHAT HEADER */}

            <div
              style={{
                padding: "18px 22px",
                borderBottom: "1px solid rgba(201,164,95,0.18)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                position: "relative",
                zIndex: 5,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                }}
              >
                <div className="nela-chat-monogram" aria-label="NELA"><img src={NELA_MARK_DATA} alt="" /></div>

                <div>
                  <h2 className="nela-chat-title"
                    style={{
                      margin: 0,
                      fontSize: "20px",
                      color: "#ead5a6",
                      letterSpacing: "1px",
                    }}
                  >
                    NELA
                  </h2>

                  <p
                    style={{
                      margin: "3px 0 0",
                      fontSize: "10px",
                      color: "#a99572",
                    }}
                  >
                    Η προσωπική σου βοηθός για ραντεβού
                  </p>
                </div>
              </div>

              {/* HEADER ACTIONS */}

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "9px",
                }}
              >
                <button type="button" className="nela-theme-button" onClick={() => setTheme((current) => current === "dark" ? "light" : "dark")} aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} title={theme === "dark" ? "Light theme" : "Dark theme"}>{theme === "dark" ? "☀" : "☾"}</button>

                {/* HAMBURGER MENU */}

                <button
                  onClick={() => setMenuOpen(!menuOpen)}
                  aria-label="Open account menu"
                  aria-expanded={menuOpen}
                  style={{
                    width: "43px",
                    height: "43px",
                    borderRadius: "12px",
                    border: "1px solid rgba(201,164,95,0.36)",
                    background: menuOpen ? "rgba(201,164,95,0.16)" : "rgba(201,164,95,0.055)",
                    color: "#ead5a6",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "5px",
                  }}
                >
                  <span
                    style={{
                      width: "18px",
                      height: "2px",
                      background: "currentColor",
                      borderRadius: "3px",
                    }}
                  />
                  <span
                    style={{
                      width: "18px",
                      height: "2px",
                      background: "currentColor",
                      borderRadius: "3px",
                    }}
                  />
                  <span
                    style={{
                      width: "18px",
                      height: "2px",
                      background: "currentColor",
                      borderRadius: "3px",
                    }}
                  />
                </button>
              </div>

              {/* DROPDOWN MENU */}

              {menuOpen && (
                <>
                  <div
                    onClick={() => setMenuOpen(false)}
                    style={{
                      position: "fixed",
                      inset: 0,
                      zIndex: 8,
                    }}
                  />

                  <div
                    style={{
                      position: "absolute",
                      top: "72px",
                      right: "20px",
                      width: "min(280px, calc(100vw - 40px))",
                      padding: "13px",
                      borderRadius: "17px",
                      border: "1px solid rgba(201,164,95,0.34)",
                      background: "linear-gradient(145deg,#21170e,#100b06 70%,#090705)",
                      boxShadow:
                        "0 20px 55px rgba(0,0,0,0.45)",
                      zIndex: 10,
                    }}
                  >
                    <div
                      style={{
                        padding: "12px 13px 15px",
                        borderBottom: "1px solid rgba(201,164,95,0.18)",
                        marginBottom: "8px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "13px",
                          color: "#f1e4c7",
                          fontWeight: 600,
                        }}
                      >
                        {getClientName(currentUser)}
                      </div>

                      <div
                        style={{
                          fontSize: "10px",
                          color: "#a99572",
                          marginTop: "5px",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {currentUser.email}
                      </div>
                    </div>

                    <div style={{ padding: "8px 13px 4px", color: "#9d8358", fontSize: "9px", letterSpacing: "1.5px", fontWeight: 700 }}>ΡΑΝΤΕΒΟΥ</div>

                    <button
                      style={menuButtonStyle}
                      onClick={() => openAppointments("upcoming")}
                    >
                      <span>📅</span>
                      <span>Τα ραντεβού μου</span>
                    </button>

                    <button
                      style={menuButtonStyle}
                      onClick={() => openAppointments("previous")}
                    >
                      <span>🗓</span>
                      <span>Ιστορικό ραντεβού</span>
                    </button>

                    <div style={menuDivider} />
                    <div style={{ padding: "8px 13px 4px", color: "#9d8358", fontSize: "9px", letterSpacing: "1.5px", fontWeight: 700 }}>ΠΡΟΣΩΠΙΚΟΣ ΧΩΡΟΣ</div>

                    <button
                      style={menuButtonStyle}
                      onClick={() =>
                        openAccountSection("history")
                      }
                    >
                      <span>💬</span>
                      <span>Ιστορικό συνομιλιών</span>
                    </button>

                    <button
                      style={menuButtonStyle}
                      onClick={() =>
                        openAccountSection("memory")
                      }
                    >
                      <span>✧</span>
                      <span>Τι θυμάται η NELA</span>
                    </button>

                    <button
                      style={menuButtonStyle}
                      onClick={() =>
                        openAccountSection("profile")
                      }
                    >
                      <span>👤</span>
                      <span>Προφίλ & ρυθμίσεις</span>
                    </button>

                    <div style={menuDivider} />

                    <button
                      style={menuButtonStyle}
                      onClick={() => {
                        setMenuOpen(false);
                        clearChat();
                      }}
                    >
                      <span>🧹</span>
                      <span>Καθαρισμός συνομιλίας</span>
                    </button>

                    <button
                      style={{
                        ...menuButtonStyle,
                        color: "#f0a6a6",
                      }}
                      onClick={logout}
                    >
                      <span>↪</span>
                      <span>Αποσύνδεση</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* CHAT MESSAGES */}

            <div
              ref={chatMessagesRef}
              className="nela-chat-messages"
              style={{
                flex: 1,
                overflowY: "auto",
                padding: "25px",
                display: "flex",
                flexDirection: "column",
                gap: "16px",
              }}
            >
              {chatMessages.length === 0 && (
                <div
                  style={{
                    textAlign: "center",
                    margin: "auto",
                    maxWidth: "400px",
                  }}
                >
                  <div className="nela-chat-welcome-monogram" aria-hidden="true"><img src={NELA_MARK_DATA} alt="" /></div>

                  <h2
                    style={{
                      ...sectionTitle,
                      color:
                        "#ead5a6",
                    }}
                  >
                    Καλώς ήρθες,{" "}
                    {getClientName(currentUser).split(" ")[0]}
                  </h2>

                  <p
                    style={{
                      ...mutedText,
                      color: "#b9aa8d",
                      lineHeight: 1.8,
                      marginBottom: "24px",
                    }}
                  >
                    Είμαι η NELA, η προσωπική σου βοηθός. Διάλεξε τι θέλεις να κάνουμε και θα σε καθοδηγήσω βήμα-βήμα.
                  </p>
                  <div style={{ width: "100%", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))", gap: "11px", textAlign: "left" }}>
                    {[
                      { icon: "✦", title: "Νέο ραντεβού", detail: "Διάλεξε διαθέσιμη ημέρα και ώρα", prompt: "Θέλω να κλείσω ένα νέο ραντεβού." },
                      { icon: "↻", title: "Αλλαγή ραντεβού", detail: "Μετακίνησε την κράτησή μου", prompt: "Θέλω να αλλάξω ένα υπάρχον ραντεβού." },
                      { icon: "×", title: "Ακύρωση", detail: "Ακύρωσε μια κράτηση", prompt: "Θέλω να ακυρώσω ένα υπάρχον ραντεβού." },
                      { icon: "◇", title: "Υπηρεσίες & τιμές", detail: "Δες τι προσφέρεται", prompt: "Θέλω να δω τις διαθέσιμες υπηρεσίες και τις τιμές τους." },
                      { icon: "◷", title: "Ωράριο λειτουργίας", detail: "Μάθε πότε είστε ανοιχτά", prompt: "Ποιες είναι οι ημέρες και ώρες λειτουργίας;" },
                      { icon: "?", title: "Μίλησε με τη NELA", detail: "Ρώτησε ό,τι χρειάζεσαι", prompt: "Θέλω να ρωτήσω κάτι." },
                    ].map((action) => (
                      <button key={action.title} type="button" onClick={() => { if (action.title === "Νέο ραντεβού") { setShowBookingPicker(false); setSelectedBookingDate(""); setSelectedBookingTime(""); setBookingBusiness(""); setBookingBusinessRecord(null); setBookingService(""); setPendingBookingBusiness(false); setPendingBookingService(false); setBookingNeedsServiceDetail(false); setBookingIntakeQuestions([]); setBookingIntakeAnswers([]); setBookingIntakeIndex(0); } sendMessage(null, action.prompt); }} disabled={chatLoading}
                        style={{ minHeight: "105px", padding: "15px 14px", borderRadius: "15px", border: "1px solid rgba(201,164,95,0.28)", background: theme === "dark" ? "linear-gradient(145deg,rgba(49,35,20,0.92),rgba(20,14,9,0.96))" : "linear-gradient(145deg,#fffdf7,#f0e4ce)", color: theme === "dark" ? "#eee1c5" : "#4b391e", textAlign: "left", cursor: chatLoading ? "wait" : "pointer", opacity: chatLoading ? 0.55 : 1, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "7px", transition: "transform .18s ease, border-color .18s ease" }}
                        onMouseEnter={(event) => { if (!chatLoading) { event.currentTarget.style.borderColor = "rgba(224,193,125,0.75)"; event.currentTarget.style.transform = "translateY(-2px)"; } }}
                        onMouseLeave={(event) => { event.currentTarget.style.borderColor = "rgba(201,164,95,0.28)"; event.currentTarget.style.transform = "translateY(0)"; }}>
                        <span style={{ color: "#d6b675", fontSize: "18px", lineHeight: 1 }}>{action.icon}</span>
                        <strong style={{ fontSize: "12px", fontWeight: 650 }}>{action.title}</strong>
                        <span style={{ color: theme === "dark" ? "#aa9878" : "#88734e", fontSize: "10px", lineHeight: 1.45 }}>{action.detail}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {chatMessages.map((item, index) => {
                const isUser = item.role === "user";

                return (
                  <div
                    key={
                      item.id ||
                      String(item.timestamp || "message") + "-" + index
                    }
                    style={{
                      alignSelf: isUser
                        ? "flex-end"
                        : "flex-start",
                      maxWidth: "82%",
                      padding: "14px 18px",
                      borderRadius: isUser
                        ? "18px 18px 5px 18px"
                        : "18px 18px 18px 5px",
                      background: isUser
                        ? "linear-gradient(135deg,#d9bd80,#a77b3c)"
                        : theme === "dark"
                          ? "linear-gradient(145deg,#261b10,#171008)"
                          : "linear-gradient(145deg,#fffdf8,#f1e7d3)",
                      color: isUser
                        ? "#ffffff"
                        : theme === "dark"
                          ? "#eee4d0"
                          : "#46371f",
                      border: isUser
                        ? "1px solid rgba(201,164,95,0.24)"
                        : "1px solid rgba(201,164,95,0.2)",
                      boxShadow: isUser
                        ? "0 5px 18px rgba(0,0,0,0.25)"
                        : "0 4px 15px rgba(0,0,0,0.08)",
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                      fontSize: "13px",
                      lineHeight: 1.75,
                    }}
                  >
                    {item.content || item.message || ""}

                    {item.timestamp && (
                      <div
                        style={{
                          fontSize: "9px",
                          opacity: 0.55,
                          marginTop: "7px",
                          textAlign: "right",
                        }}
                      >
                        {new Date(
                          item.timestamp
                        ).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {showBookingPicker && (
                <section style={{alignSelf:"stretch",width:"100%",padding:18,borderRadius:20,border:"1px solid rgba(201,164,95,.35)",background:theme==="dark"?"linear-gradient(145deg,#21170e,#0c0906)":"linear-gradient(145deg,#fffdf7,#f1e7d3)",color:theme==="dark"?"#eee4d0":"#46371f"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,marginBottom:16}}>
                    <div><div style={{color:"#d6b675",fontSize:10,letterSpacing:2,fontWeight:800}}>NELA BOOKING</div><strong style={{display:"block",fontSize:18,marginTop:5}}>Πότε σε εξυπηρετεί;</strong><div style={{fontSize:11,opacity:.7,marginTop:4}}>Υπηρεσία: <b>{bookingService}</b> · Επίλεξε ημέρα και ώρα.</div></div>
                    <button type="button" aria-label="Κλείσιμο ημερολογίου" onClick={()=>setShowBookingPicker(false)} style={{border:0,background:"rgba(201,164,95,.12)",color:"inherit",width:34,height:34,borderRadius:"50%",fontSize:20,cursor:"pointer"}}>×</button>
                  </div>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                    <button type="button" disabled={!canGoPreviousMonth} onClick={()=>{setBookingMonth(new Date(bookingMonth.getFullYear(),bookingMonth.getMonth()-1,1));setSelectedBookingDate("");setSelectedBookingTime("");}} style={{width:38,height:38,borderRadius:11,border:"1px solid rgba(201,164,95,.3)",background:"rgba(201,164,95,.08)",color:"inherit",cursor:canGoPreviousMonth?"pointer":"not-allowed",opacity:canGoPreviousMonth?1:.3}}>‹</button>
                    <strong style={{fontSize:14,textTransform:"capitalize"}}>{bookingMonth.toLocaleDateString("el-GR",{month:"long",year:"numeric"})}</strong>
                    <button type="button" disabled={!canGoNextMonth} onClick={()=>{setBookingMonth(new Date(bookingMonth.getFullYear(),bookingMonth.getMonth()+1,1));setSelectedBookingDate("");setSelectedBookingTime("");}} style={{width:38,height:38,borderRadius:11,border:"1px solid rgba(201,164,95,.3)",background:"rgba(201,164,95,.08)",color:"inherit",cursor:canGoNextMonth?"pointer":"not-allowed",opacity:canGoNextMonth?1:.3}}>›</button>
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(7,minmax(0,1fr))",gap:5,marginBottom:6}}>{["Δε","Τρ","Τε","Πε","Πα","Σα","Κυ"].map(label=><div key={label} style={{textAlign:"center",fontSize:10,fontWeight:700,opacity:.6,padding:"7px 0"}}>{label}</div>)}</div>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(7,minmax(0,1fr))",gap:5}}>
                    {Array.from({length:firstWeekdayOffset},(_,i)=><span key={"blank-"+i}/>)}
                    {Array.from({length:daysInBookingMonth},(_,i)=>{
                      const date=new Date(bookingMonth.getFullYear(),bookingMonth.getMonth(),i+1);
                      const key=date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
                      const day=monthDays.find(item=>item.key===key); const selected=selectedBookingDate===key; const isPast=date<bookingWindowStart;
                      return <button key={key} type="button" disabled={isPast} onClick={()=>{setSelectedBookingDate(key);setSelectedBookingTime("");}} title={day?.slots.length?day.slots.length+" διαθέσιμες ώρες":"Επίλεξε ημέρα και πρότεινε ώρα"} style={{minWidth:0,aspectRatio:"1",borderRadius:11,border:selected?"1px solid #f1d58f":"1px solid rgba(201,164,95,.28)",background:selected?"linear-gradient(145deg,#e4c98e,#a77b3c)":"rgba(201,164,95,.08)",color:selected?"#21170e":"inherit",opacity:isPast?.24:1,cursor:isPast?"not-allowed":"pointer",fontSize:12,fontWeight:750,position:"relative"}}>{i+1}<span style={{position:"absolute",bottom:4,left:"50%",transform:"translateX(-50%)",width:4,height:4,borderRadius:"50%",background:selected?"#21170e":"#d6b675"}}/></button>;
                    })}
                  </div>
                  <div style={{display:"flex",gap:12,flexWrap:"wrap",fontSize:10,opacity:.7,marginTop:10}}><span>● Διαθέσιμη ημέρα</span><span>◌ Μη διαθέσιμη</span></div>
                  {monthDays.length===0&&<p style={{fontSize:12,marginTop:13,opacity:.75}}>Δεν υπάρχουν ημερομηνίες σε αυτόν τον μήνα.</p>}
                  {selectedBookingDate&&<div style={{marginTop:17,paddingTop:15,borderTop:"1px solid rgba(201,164,95,.2)"}}>
                    <strong style={{display:"block",fontSize:12,marginBottom:10,color:"#d6b675",textTransform:"capitalize"}}>{new Date(selectedBookingDate+"T12:00:00").toLocaleDateString("el-GR",{weekday:"long",day:"numeric",month:"long"})} · Ώρες</strong>
                    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(68px,1fr))",gap:7}}>{getOpenSlotsForDate(new Date(selectedBookingDate+"T12:00:00")).map(time=><button key={time} type="button" onClick={()=>setSelectedBookingTime(time)} style={{padding:"11px 6px",borderRadius:10,border:selectedBookingTime===time?"1px solid #f1d58f":"1px solid rgba(201,164,95,.3)",background:selectedBookingTime===time?"linear-gradient(145deg,#e4c98e,#a77b3c)":"rgba(201,164,95,.08)",color:selectedBookingTime===time?"#21170e":"inherit",cursor:"pointer",fontWeight:750,fontSize:12}}>{time}</button>)}</div>
                    {getOpenSlotsForDate(new Date(selectedBookingDate+"T12:00:00")).length===0&&<div style={{marginTop:10}}><p style={{fontSize:11,lineHeight:1.5,opacity:.75,margin:"0 0 8px"}}>Η επιχείρηση δεν έχει διαθέσιμο ωράριο καταχωρισμένο για αυτή την ημέρα. Μπορείς να επιλέξεις ώρα ανά μισή ώρα. Η κράτηση επιβεβαιώνεται αυτόματα.</p><label style={{display:"block",fontSize:11,marginBottom:6}}>Προτεινόμενη ώρα</label><input aria-label="Προτεινόμενη ώρα" type="time" step="1800" value={selectedBookingTime} onChange={event=>setSelectedBookingTime(event.target.value)} style={{width:"100%",padding:12,borderRadius:10,border:"1px solid rgba(201,164,95,.35)",background:"rgba(201,164,95,.08)",color:"inherit",fontSize:15}}/></div>}
                  </div>}
                  <button type="button" disabled={!selectedBookingDate||!selectedBookingTime||chatLoading} onClick={continueWithBookingTime} style={{width:"100%",marginTop:17,padding:13,border:0,borderRadius:12,background:"linear-gradient(135deg,#e0c58d,#a77b3c)",color:"#fff",fontWeight:800,opacity:selectedBookingDate&&selectedBookingTime?1:.45,cursor:selectedBookingDate&&selectedBookingTime?"pointer":"not-allowed"}}>Επιβεβαίωση κράτησης →</button>
                  <div style={{fontSize:10,opacity:.55,textAlign:"center",marginTop:9}}>Εμφανίζονται έως 12 μήνες μπροστά, σύμφωνα με το δηλωμένο ωράριο.</div>
                </section>
              )}

              {chatLoading && (
                <div
                  style={{
                    alignSelf: "flex-start",
                    padding: "13px 18px",
                    borderRadius: "18px 18px 18px 5px",
                    border:
                      "1px solid rgba(201,164,95,0.2)",
                    background:
                      theme === "dark"
                        ? "#21170e"
                        : "#fff8e9",
                    color:
                      theme === "dark" ? "#d8c59c" : "#72551f",
                    fontSize: "12px",
                  }}
                >
                  Η NELA ετοιμάζει την απάντησή της...
                </div>
              )}
            </div>

            <div style={{ padding: "0 18px 8px", display: "flex", justifyContent: "flex-start" }}>
              <button
                type="button"
                onClick={() => {
                  if (!bookingBusiness) {
                    const prompt = { id:createId(), role:"assistant", content:"Πριν ανοίξω το ημερολόγιο, πες μου σε ποια επιχείρηση θέλεις να κλείσεις ραντεβού.", timestamp:new Date().toISOString(), clientId:currentUser.id };
                    saveChatHistory([...chatMessages,prompt]);
                    setPendingBookingBusiness(true);
                    return;
                  }
                  if (!bookingService) {
                    const prompt = { id:createId(), role:"assistant", content:"Σε ποια υπηρεσία της επιχείρησης " + bookingBusiness + " θέλεις να κλείσεις ραντεβού;", timestamp:new Date().toISOString(), clientId:currentUser.id };
                    saveChatHistory([...chatMessages,prompt]);
                    setPendingBookingService(true);
                    return;
                  }
                  setShowBookingPicker((visible) => !visible);
                  setSelectedBookingDate("");
                  setSelectedBookingTime("");
                }}
                style={{ border: "1px solid rgba(201,164,95,.45)", borderRadius: 999, padding: "9px 14px", background: "rgba(201,164,95,.10)", color: theme === "dark" ? "#e8d2a4" : "#755522", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
              >
                ◷ Επιλογή ημέρας & ώρας
              </button>
            </div>

            {/* CHAT INPUT */}

            <form
              className="nela-chat-composer"
              onSubmit={sendMessage}
              style={{
                display: "flex",
                gap: "10px",
                padding: "18px",
                borderTop:
                  "1px solid rgba(201,164,95,0.18)",
                background:
                  theme === "dark"
                    ? "rgba(9,7,5,0.78)"
                    : "rgba(255,250,239,0.92)",
                borderRadius: "0 0 22px 22px",
              }}
            >
              <input
                ref={chatInputRef}
                autoFocus
                type="text"
                value={chatInput}
                onChange={(event) =>
                  setChatInput(event.target.value)
                }
                placeholder="Γράψε το μήνυμά σου στη NELA..."
                disabled={chatLoading}
                style={{
                  flex: 1,
                  minWidth: 0,
                  height: "49px",
                  borderRadius: "30px",
                  padding: "0 19px",
                  outline: "none",
                  border:
                    "1px solid rgba(201,164,95,0.28)",
                  background:
                    theme === "dark"
                      ? "rgba(255,255,255,0.055)"
                      : "#fffdf8",
                  color:
                    theme === "dark" ? "#eee4d0" : "#46371f",
                  fontSize: "12px",
                }}
              />

              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                style={{
                  minWidth: "95px",
                  border: "none",
                  borderRadius: "30px",
                  padding: "0 20px",
                  color: "#ffffff",
                  background:
                    "linear-gradient(135deg,#e0c58d,#a77b3c)",
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: 600,
                  opacity:
                    chatLoading || !chatInput.trim() ? 0.5 : 1,
                  boxShadow:
                    "0 5px 18px rgba(154,109,48,0.18)",
                }}
              >
                Send
              </button>
            </form>
          </div>
        )}

        {/* MESSAGES */}

        {(error || message) && (
          <div
            className={"nela-message " + (error ? "error" : "success")}
          >
            {error || message}
          </div>
        )}
      </section>

      {/* FOOTER */}

      <footer className="nela-footer">
        <span>© {new Date().getFullYear()} NELA</span>
        <span>Smart appointments. Effortlessly.</span>
      </footer>
    </main>
  );
}
