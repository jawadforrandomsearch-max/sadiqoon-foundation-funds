import React, { useState, useEffect } from "react";
import { 
  Heart, 
  Shield, 
  Trash2, 
  CheckCircle, 
  Plus, 
  Search, 
  BookOpen, 
  DollarSign, 
  Calendar, 
  User, 
  GraduationCap, 
  Lock, 
  LogOut, 
  RefreshCw, 
  Globe, 
  Info, 
  ArrowRight,
  TrendingUp,
  Award,
  AlertTriangle,
  Lightbulb,
  Edit3,
  Eye,
  Settings,
  Download,
  FileSpreadsheet
} from "lucide-react";
import { Donation, Disbursement, DatabaseState } from "./types";

export default function App() {
  // Mobile Nav Toggle (For smaller screens)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  // App navigation: "portal" | "admin"
  const [activeTab, setActiveTab] = useState<"portal" | "admin">("portal");
  
  // Ledger view toggle: "donations" | "disbursements"
  const [ledgerSubTab, setLedgerSubTab] = useState<"donations" | "disbursements">("donations");

  // Public state
  const [publicDonations, setPublicDonations] = useState<Donation[]>([]);
  const [publicDisbursements, setPublicDisbursements] = useState<Disbursement[]>([]);
  const [publicStats, setPublicStats] = useState({
    totalDonations: 0,
    totalDisbursements: 0,
    donorsCount: 0,
    disbursementsCount: 0
  });
  const [isLoadingPublic, setIsLoadingPublic] = useState(true);

  // Admin authentication and state
  const [adminPinInput, setAdminPinInput] = useState("");
  const [adminPin, setAdminPin] = useState("78067806Jawad/"); // Defaults to stable secure PIN, updated upon sync
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [adminState, setAdminState] = useState<DatabaseState | null>(null);
  const [isLoadingAdmin, setIsLoadingAdmin] = useState(false);
  
  // Admin custom PIN update
  const [newPin, setNewPin] = useState("");
  const [pinChangeSuccess, setPinChangeSuccess] = useState<string | null>(null);

  // Form states: Donation
  const [donationForm, setDonationForm] = useState({
    id: "", // Present only in edit mode
    donorName: "",
    amount: "",
    date: new Date().toISOString().split("T")[0],
    notes: "",
    paymentMethod: "Easypaisa"
  });
  const [donationFormError, setDonationFormError] = useState<string | null>(null);
  const [isDonationEditMode, setIsDonationEditMode] = useState(false);

  // Form states: Disbursement
  const [disbursementForm, setDisbursementForm] = useState({
    id: "", // Present only in edit mode
    amount: "",
    date: new Date().toISOString().split("T")[0],
    purpose: "",
    notes: "",
    recipientName: ""
  });
  const [disbursementFormError, setDisbursementFormError] = useState<string | null>(null);
  const [isDisbursementEditMode, setIsDisbursementEditMode] = useState(false);

  // Global Toast Alert
  const [alert, setAlert] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Copy to clipboard helper states
  const [copied, setCopied] = useState(false);
  const handleCopyAccount = () => {
    try {
      navigator.clipboard.writeText("+923705672353");
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
      showAlert("Easypaisa account number copied directly to clipboard!");
    } catch (err) {
      // Fallback
    }
  };

  // CSV Generation & Download Helpers for offline accounting
  const escapeCSVField = (field: string | number | undefined | null): string => {
    if (field === undefined || field === null) return "";
    const str = String(field);
    const escaped = str.replace(/"/g, '""');
    return `"${escaped}"`;
  };

  const triggerCSVDownload = (filename: string, csvContent: string) => {
    try {
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", filename);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("CSV download failed:", err);
      showAlert("Export CSV failed.", "error");
    }
  };

  const downloadFullLedgerCSV = () => {
    if (!adminState) return;
    
    // Header row
    const headers = ["Type", "Date", "Party Name (Donor/Recipient)", "Amount (PKR)", "Method / Purpose Category", "Notes / Details"];
    
    const donationsRowData = adminState.donations.map(don => ({
      type: "Donation",
      date: don.date,
      name: don.donorName,
      amount: don.amount,
      category: don.paymentMethod,
      notes: don.notes || ""
    }));

    const disbursementsRowData = adminState.disbursements.map(disb => ({
      type: "Disbursement",
      date: disb.date,
      name: disb.recipientName,
      amount: disb.amount,
      category: disb.purpose,
      notes: disb.notes || ""
    }));

    // Merge and sort in descending chronological order
    const merged = [...donationsRowData, ...disbursementsRowData].sort((a, b) => {
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

    const rows = [
      headers.join(","),
      ...merged.map(item => [
        escapeCSVField(item.type),
        escapeCSVField(item.date),
        escapeCSVField(item.name),
        item.amount,
        escapeCSVField(item.category),
        escapeCSVField(item.notes)
      ].join(","))
    ];

    const csvContent = "\uFEFF" + rows.join("\n");
    triggerCSVDownload(`sadiqoon_comprehensive_ledger_${new Date().toISOString().split('T')[0]}.csv`, csvContent);
    showAlert("Unified transaction ledger CSV successfully exported!");
  };

  const downloadDonationsCSV = () => {
    if (!adminState || adminState.donations.length === 0) {
      showAlert("No donation records available to export.", "error");
      return;
    }

    const headers = ["Donation ID", "Donor Name", "Date Received", "Payment Method", "Amount (PKR)", "Notes / Intent"];
    const rows = [
      headers.join(","),
      ...adminState.donations.map(don => [
        escapeCSVField(don.id),
        escapeCSVField(don.donorName),
        escapeCSVField(don.date),
        escapeCSVField(don.paymentMethod),
        don.amount,
        escapeCSVField(don.notes)
      ].join(","))
    ];

    const csvContent = "\uFEFF" + rows.join("\n");
    triggerCSVDownload(`sadiqoon_donations_registry_${new Date().toISOString().split('T')[0]}.csv`, csvContent);
    showAlert("Donations registry CSV successfully exported!");
  };

  const downloadDisbursementsCSV = () => {
    if (!adminState || adminState.disbursements.length === 0) {
      showAlert("No disbursement records available to export.", "error");
      return;
    }

    const headers = ["Disbursement ID", "Recipient Uncensored Student Name", "Date Sent/Disbursed", "Support Use / Purpose Category", "Amount Sent (PKR)", "Audit Notes / Detail"];
    const rows = [
      headers.join(","),
      ...adminState.disbursements.map(disb => [
        escapeCSVField(disb.id),
        escapeCSVField(disb.recipientName),
        escapeCSVField(disb.date),
        escapeCSVField(disb.purpose),
        disb.amount,
        escapeCSVField(disb.notes)
      ].join(","))
    ];

    const csvContent = "\uFEFF" + rows.join("\n");
    triggerCSVDownload(`sadiqoon_disbursements_audit_${new Date().toISOString().split('T')[0]}.csv`, csvContent);
    showAlert("Disbursements audit CSV successfully exported!");
  };

  // Ledger Filter query
  const [searchQuery, setSearchQuery] = useState("");

  const showAlert = (text: string, type: "success" | "error" = "success") => {
    setAlert({ text, type });
    setTimeout(() => {
      setAlert(null);
    }, 5500);
  };

  // Sync public statistics and transaction ledgers
  const fetchPublicData = async () => {
    setIsLoadingPublic(true);
    try {
      const resp = await fetch("/api/public-data");
      if (resp.ok) {
        const json = await resp.json();
        setPublicDonations(json.donations || []);
        setPublicDisbursements(json.disbursements || []);
        if (json.stats) {
          setPublicStats(json.stats);
        }
      } else {
        console.error("Failed to read public database records from serve node");
      }
    } catch (err) {
      console.error("Failed connecting to public API endpoint:", err);
    } finally {
      setIsLoadingPublic(false);
    }
  };

  // Sync complete database for admin (including sensitive recipient fields)
  const fetchAdminData = async (pinCodeToUse: string) => {
    setIsLoadingAdmin(true);
    try {
      const resp = await fetch("/api/admin/data", {
        headers: { "admin-pin": pinCodeToUse }
      });
      if (resp.ok) {
        const fullDb: DatabaseState = await resp.json();
        setAdminState(fullDb);
      } else {
        const errJson = await resp.json();
        setAuthError(errJson.error || "Administrative session credentials expired.");
        setIsAuthorized(false);
        sessionStorage.removeItem("sadiqoon_admin_pin");
      }
    } catch (err) {
      setAuthError("Failed contacting administrative backend server.");
    } finally {
      setIsLoadingAdmin(false);
    }
  };

  // Handle Admin Auth
  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!adminPinInput.trim()) {
      setAuthError("Please input the access PIN.");
      return;
    }

    try {
      const resp = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "admin-pin": adminPinInput }
      });

      const data = await resp.json();
      if (resp.ok && data.success) {
        setIsAuthorized(true);
        setAdminPin(adminPinInput);
        sessionStorage.setItem("sadiqoon_admin_pin", adminPinInput);
        fetchAdminData(adminPinInput);
        showAlert("Admin Access Granted. Ledger Control Panel Active.");
      } else {
        setAuthError(data.error || "Incorrect Sadiqoon Access PIN entered.");
      }
    } catch (err) {
      setAuthError("Error authenticating admin credential keys.");
    }
  };

  // Auto sign-in if PIN cached inside current browser session
  useEffect(() => {
    fetchPublicData();
    const cachedPin = sessionStorage.getItem("sadiqoon_admin_pin");
    if (cachedPin) {
      setAdminPinInput(cachedPin);
      setAdminPin(cachedPin);
      setIsAuthorized(true);
      fetchAdminData(cachedPin);
    }
  }, []);

  // Handle Log out
  const handleLogout = () => {
    sessionStorage.removeItem("sadiqoon_admin_pin");
    setIsAuthorized(false);
    setAdminState(null);
    setAdminPinInput("");
    showAlert("Administration dashboard closed.");
  };

  // Handle Change Pin
  const handleUpdatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinChangeSuccess(null);
    if (!newPin.trim() || newPin.trim().length < 4) {
      showAlert("PIN must be 4 characters or digits long.", "error");
      return;
    }

    try {
      const resp = await fetch("/api/admin/change-pin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "admin-pin": adminPin
        },
        body: JSON.stringify({ newPin })
      });

      if (resp.ok) {
        setAdminPin(newPin);
        setAdminPinInput(newPin);
        sessionStorage.setItem("sadiqoon_admin_pin", newPin);
        setPinChangeSuccess(`PIN updated successfully! Your new admin access code is: "${newPin}"`);
        setNewPin("");
        showAlert("Access code updated.");
        fetchAdminData(newPin);
      } else {
        showAlert("Could not update authorization PIN.", "error");
      }
    } catch (err) {
      showAlert("Network error while updating PIN.", "error");
    }
  };

  // Synthesizes a beautiful gold donation chime sound dynamically using Web Audio API
  const playSuccessSound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const startTime = ctx.currentTime;
      
      // Chime note 1 (High frequency harmonic)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(880, startTime); // A5
      osc1.frequency.exponentialRampToValueAtTime(1320, startTime + 0.15); // E6
      
      gain1.gain.setValueAtTime(0.15, startTime);
      gain1.gain.exponentialRampToValueAtTime(0.001, startTime + 0.4);
      
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(startTime);
      osc1.stop(startTime + 0.4);

      // Chime note 2 (Slight delay, higher gold ring)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(1320, startTime + 0.08); // E6
      osc2.frequency.exponentialRampToValueAtTime(1760, startTime + 0.25); // A6
      
      gain2.gain.setValueAtTime(0.12, startTime + 0.08);
      gain2.gain.exponentialRampToValueAtTime(0.001, startTime + 0.6);
      
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(startTime + 0.08);
      osc2.stop(startTime + 0.6);
    } catch (err) {
      console.warn("Audio Context blocked or failed:", err);
    }
  };

  // Save Donation (Add / Edit)
  const handleSaveDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    setDonationFormError(null);

    const donationAmt = parseFloat(donationForm.amount);
    if (!donationForm.donorName.trim()) {
      setDonationFormError("Donor Name cannot be set as empty.");
      return;
    }
    if (isNaN(donationAmt) || donationAmt <= 0) {
      setDonationFormError("Please enter a positive donation amount.");
      return;
    }

    // Play golden coin chime sound
    playSuccessSound();

    try {
      const resp = await fetch("/api/admin/donation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "admin-pin": adminPin
        },
        body: JSON.stringify({ donation: donationForm })
      });

      const data = await resp.json();
      if (resp.ok && data.success) {
        setAdminState(data.db);
        showAlert(donationForm.id ? "Donation registry updated." : "New donation recorded and added.");
        // Clear Form fields
        setDonationForm({
          id: "",
          donorName: "",
          amount: "",
          date: new Date().toISOString().split("T")[0],
          notes: "",
          paymentMethod: "Easypaisa"
        });
        setIsDonationEditMode(false);
        fetchPublicData(); // Reload statistics on public screen
      } else {
        setDonationFormError(data.error || "Unable to save donation registry.");
      }
    } catch (err) {
      setDonationFormError("Server error saving donation logs.");
    }
  };

  // Edit Donation entry hook
  const startEditDonation = (don: Donation) => {
    setDonationForm({
      id: don.id,
      donorName: don.donorName,
      amount: String(don.amount),
      date: don.date,
      notes: don.notes || "",
      paymentMethod: don.paymentMethod || "Bank Transfer"
    });
    setIsDonationEditMode(true);
    setDonationFormError(null);
    document.getElementById("donation-form-anchor")?.scrollIntoView({ behavior: 'smooth' });
  };

  // Undo Donation edit selection
  const cancelDonationEdit = () => {
    setDonationForm({
      id: "",
      donorName: "",
      amount: "",
      date: new Date().toISOString().split("T")[0],
      notes: "",
      paymentMethod: "Easypaisa"
    });
    setIsDonationEditMode(false);
    setDonationFormError(null);
  };

  const handleDeleteDonation = async (id: string) => {
    if (!window.confirm("Delete this donation entry from database forever?")) return;
    try {
      const resp = await fetch(`/api/admin/donation/${id}`, {
        method: "DELETE",
        headers: { "admin-pin": adminPin }
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        setAdminState(data.db);
        showAlert("Donation registry record permanently removed.");
        fetchPublicData();
      } else {
        showAlert(data.error || "Failed to delete donation from ledger.", "error");
      }
    } catch (err) {
      showAlert("Communication error.", "error");
    }
  };

  // Save Disbursement (Add / Edit)
  const handleSaveDisbursement = async (e: React.FormEvent) => {
    e.preventDefault();
    setDisbursementFormError(null);

    const disbAmt = parseFloat(disbursementForm.amount);
    if (!disbursementForm.purpose.trim()) {
      setDisbursementFormError("Disbursement purpose or category cannot be blank.");
      return;
    }
    if (!disbursementForm.recipientName.trim()) {
      setDisbursementFormError("Student recipient identity is mandatory for Admin logs.");
      return;
    }
    if (isNaN(disbAmt) || disbAmt <= 0) {
      setDisbursementFormError("Please enter a positive integer amount.");
      return;
    }

    try {
      const resp = await fetch("/api/admin/disbursement", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "admin-pin": adminPin
        },
        body: JSON.stringify({ disbursement: disbursementForm })
      });

      const data = await resp.json();
      if (resp.ok && data.success) {
        setAdminState(data.db);
        showAlert(disbursementForm.id ? "Disbursement ledger entry updated." : "New student aid disbursement allocated.");
        // Clear Form fields
        setDisbursementForm({
          id: "",
          amount: "",
          date: new Date().toISOString().split("T")[0],
          purpose: "",
          notes: "",
          recipientName: ""
        });
        setIsDisbursementEditMode(false);
        fetchPublicData(); // Reload statistics on public screen
      } else {
        setDisbursementFormError(data.error || "Unable to save student disbursement.");
      }
    } catch (err) {
      setDisbursementFormError("Server error saving student disbursement.");
    }
  };

  // Edit Disbursement entry hook
  const startEditDisbursement = (disb: Disbursement) => {
    setDisbursementForm({
      id: disb.id,
      amount: String(disb.amount),
      date: disb.date,
      purpose: disb.purpose,
      notes: disb.notes || "",
      recipientName: disb.recipientName
    });
    setIsDisbursementEditMode(true);
    setDisbursementFormError(null);
    document.getElementById("disbursement-form-anchor")?.scrollIntoView({ behavior: 'smooth' });
  };

  // Undo Disbursement edit selection
  const cancelDisbursementEdit = () => {
    setDisbursementForm({
      id: "",
      amount: "",
      date: new Date().toISOString().split("T")[0],
      purpose: "",
      notes: "",
      recipientName: ""
    });
    setIsDisbursementEditMode(false);
    setDisbursementFormError(null);
  };

  const handleDeleteDisbursement = async (id: string) => {
    if (!window.confirm("Verify deleting this student aid payment?")) return;
    try {
      const resp = await fetch(`/api/admin/disbursement/${id}`, {
        method: "DELETE",
        headers: { "admin-pin": adminPin }
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        setAdminState(data.db);
        showAlert("Disbursement log deleted.");
        fetchPublicData();
      } else {
        showAlert(data.error || "Failed to delete student disbursement transaction.", "error");
      }
    } catch (err) {
      showAlert("Communication error.", "error");
    }
  };

  // Reset database representation back to seed metrics
  const triggerResetDatabase = async () => {
    if (!window.confirm("CRITICAL RESET: Clear the entire Sadiqoon database back to 0 PKR empty records? This will delete all custom records.")) return;
    try {
      const resp = await fetch("/api/admin/reset-db", {
        method: "POST",
        headers: { "admin-pin": adminPin }
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        setAdminState(data.db);
        showAlert("Sadiqoon database successfully cleared back to 0 PKR.");
        fetchPublicData();
      } else {
        showAlert("Failed resetting database.", "error");
      }
    } catch (err) {
      showAlert("Connection failure resetting database.", "error");
    }
  };

  // Filtering ledger queries
  const filteredDonations = publicDonations.filter(d => {
    const q = searchQuery.toLowerCase();
    return d.donorName.toLowerCase().includes(q) || 
           (d.notes && d.notes.toLowerCase().includes(q)) || 
           (d.paymentMethod && d.paymentMethod.toLowerCase().includes(q));
  });

  const filteredDisbursements = publicDisbursements.filter(d => {
    const q = searchQuery.toLowerCase();
    return d.purpose.toLowerCase().includes(q) || 
           (d.notes && d.notes.toLowerCase().includes(q));
  });

  // Calculate percentage used mapping
  const disbursementRatio = publicStats.totalDonations > 0 
    ? Math.min(100, Math.round((publicStats.totalDisbursements / publicStats.totalDonations) * 100))
    : 0;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans selection:bg-[#D4AF37]/30">
      
      {/* Universal Sticky Top Alert Block */}
      {alert && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md bg-white rounded-xl border-l-4 border-[#D4AF37] shadow-2xl p-4 transition-all animate-bounce">
          <div className="flex items-start gap-3">
            {alert.type === "success" ? (
              <div className="p-1.5 bg-amber-50 text-[#D4AF37] rounded-lg shrink-0">
                <CheckCircle className="h-5 w-5" />
              </div>
            ) : (
              <div className="p-1.5 bg-red-100 text-red-800 rounded-lg shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
            )}
            <div>
              <p className="text-xs font-semibold text-slate-900">Ledger Alert</p>
              <p className="text-xs text-slate-600 mt-0.5">{alert.text}</p>
            </div>
          </div>
        </div>
      )}

      {/* Primary Brand Navbar Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            
            {/* Sadiqoon Brand Identity */}
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab("portal")}>
              <div className="h-11 w-11 rounded-xl bg-gradient-to-tr from-[#0A1931] to-[#1E3E68] flex items-center justify-center text-[#D4AF37] shadow-md shadow-amber-700/10">
                <Heart className="h-6 w-6 stroke-[2.5px] fill-current" />
              </div>
              <div>
                <span className="font-display font-black text-lg tracking-tight text-[#0A1931] block">
                  SADIQOON <span className="text-[#D4AF37] font-extrabold text-[10px] tracking-widest uppercase block -mt-1.5">Foundation</span>
                </span>
                <span className="text-[10px] font-mono font-medium text-slate-400 block -mt-1">Transparency Portal</span>
              </div>
            </div>

            {/* Navigation Options - Sadiqoon Dual Modules */}
            <nav className="hidden md:flex items-center gap-2 bg-slate-100 p-1.5 rounded-xl">
              <button
                id="portal-tab-btn"
                onClick={() => { setActiveTab("portal"); setMobileMenuOpen(false); }}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === "portal" 
                    ? "bg-white text-[#0A1931] shadow-sm font-bold" 
                    : "text-slate-600 hover:text-[#0A1931]"
                }`}
              >
                <Globe className="h-4 w-4 text-[#D4AF37]" />
                Transparency Portal (User view)
              </button>
              
              <button
                id="admin-tab-btn"
                onClick={() => { setActiveTab("admin"); setMobileMenuOpen(false); }}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === "admin" 
                    ? "bg-[#0A1931] text-white shadow-sm border border-[#D4AF37]/30" 
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Lock className="h-4 w-4 text-[#D4AF37]" />
                Admin Dashboard ({isAuthorized ? "Unlocked" : "Locked"})
              </button>
            </nav>

            {/* Mobile Menu Action Trigger */}
            <div className="md:hidden">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 text-[#0A1931] hover:bg-slate-100 rounded-lg"
              >
                <Settings className="h-5 w-5" />
              </button>
            </div>

          </div>
        </div>

        {/* Mobile Navigation Panel */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white shadow-lg">
            <div className="p-4 space-y-2">
              <button
                onClick={() => { setActiveTab("portal"); setMobileMenuOpen(false); }}
                className={`w-full text-left px-4 py-3 rounded-lg text-sm font-semibold block ${
                  activeTab === "portal" ? "bg-amber-50/50 text-[#0A1931] border-l-4 border-[#D4AF37]" : "text-slate-700"
                }`}
              >
                🌐 Transparency Portal
              </button>
              <button
                onClick={() => { setActiveTab("admin"); setMobileMenuOpen(false); }}
                className={`w-full text-left px-4 py-3 rounded-lg text-sm font-semibold block ${
                  activeTab === "admin" ? "bg-[#0A1931] text-white border-l-4 border-[#D4AF37]" : "text-slate-700"
                }`}
              >
                🔑 Admin Dashboard ({isAuthorized ? "Active" : "Locked"})
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Core Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* ================================== USER MODULE: TRANSPARENCY PORTAL ================================== */}
        {activeTab === "portal" && (
          <div className="space-y-10">
            
            {/* Visual Header / Showcase banner */}
            <section className="bg-[#0A1931] rounded-3xl p-8 sm:p-12 relative overflow-hidden shadow-xl text-white border-b-4 border-[#D4AF37]">
              <div className="absolute inset-0 bg-[linear-gradient(to_right,#152e55_1px,transparent_1px),linear-gradient(to_bottom,#152e55_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-35"></div>
              <div className="absolute bottom-0 right-0 w-80 h-80 bg-[#D4AF37]/10 rounded-full blur-3xl pointer-events-none"></div>
              <div className="absolute -top-10 -left-10 w-60 h-60 bg-blue-500/10 rounded-full blur-2xl pointer-events-none"></div>

              <div className="relative max-w-2xl space-y-4">
                <span className="inline-flex items-center gap-1.5 bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-[10px] font-bold tracking-widest uppercase px-3 py-1 rounded-full">
                  <Shield className="h-3 w-3" /> Fully Audited Financial Ledger
                </span>
                <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl tracking-tight leading-none text-white">
                  Sadiqoon Foundation <br /><span className="text-[#D4AF37]">Empowerment Registry</span>
                </h1>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-sans">
                  Named after the <strong className="text-[#D4AF37]">"Sadiqoon" (The Truthful Ones)</strong>, this transparent ledger ensures absolute clarity. We display live recordings of benevolent payments received from donor entities, alongside anonymized disbursement transfers sent to students.
                </p>
                <div className="pt-2">
                  <span className="text-xs text-slate-450 font-mono block">
                    Current active live synchronization code: <code className="text-[#D4AF37] font-semibold">database.json</code>
                  </span>
                </div>
              </div>
            </section>

            {/* Sadiqoon Direct Donation Payment Target Box */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-md p-6 relative overflow-hidden flex flex-col lg:flex-row items-center justify-between gap-6 transition-all hover:border-[#D4AF37]/50">
              {/* Decorative gold left-border line */}
              <div className="absolute left-0 top-0 bottom-0 w-2.5 bg-[#D4AF37]"></div>
              
              <div className="space-y-2 pl-4 flex-1">
                <span className="inline-flex items-center gap-1.5 bg-[#0A1931]/5 text-[#0A1931] font-mono text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-full">
                  <span className="h-2 w-2 rounded-full bg-[#D4AF37] animate-pulse"></span> Sincere Contribution Account (Direct Deposit)
                </span>
                <h3 className="text-xl font-display font-black text-[#0A1931] tracking-tight">
                  Support Sadiqoon Educational Mission
                </h3>
                <p className="text-xs text-slate-500 max-w-xl leading-relaxed">
                  Send your generous zakat, sadqah, or general educational support directly to Sadiqoon's official payment target account below. Once transferred, Sadiqoon administrators will index and record your funds into the audited public database with transparent student aid receipts.
                </p>
              </div>

              {/* Main Credentials Highlight Card */}
              <div className="w-full lg:w-auto shrink-0 bg-[#0A1931] text-white p-5 rounded-2xl border border-[#D4AF37]/50 shadow-lg relative overflow-hidden transition-all duration-300 hover:scale-[1.01] hover:shadow-xl">
                <div className="absolute top-0 right-0 w-16 h-16 bg-[#D4AF37]/5 rounded-full blur-xl"></div>
                
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 text-sm font-black rounded-xl bg-gradient-to-tr from-[#D4AF37] to-[#F1C40F] text-[#0A1931] flex items-center justify-center font-display shadow-md">
                    ep
                  </div>
                  <div className="flex-1 min-w-[180px]">
                    <span className="text-[10px] text-[#D4AF37] font-mono font-bold uppercase tracking-wider block">Official Easypaisa Account</span>
                    <span className="font-display font-black text-2xl tracking-tight block text-white mt-0.5 select-all">
                      +923705672353
                    </span>
                    <p className="text-xs text-slate-300 mt-1">
                      Holder: <strong className="text-white font-extrabold font-sans">Syed Muhammad Jawad</strong>
                    </p>
                  </div>
                  
                  <button
                    onClick={handleCopyAccount}
                    className="ml-2 px-3 py-2 bg-white/10 hover:bg-white/20 active:bg-white/30 text-[#D4AF37] hover:text-white rounded-lg text-xs font-semibold transition-all border border-[#D4AF37]/20 flex flex-col items-center gap-1 shrink-0"
                    title="Copy Account Number to Clipboard"
                  >
                    <span className="text-[10px] uppercase font-bold tracking-wider">{copied ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Performance Tracker Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
                <div className="flex justify-between items-start">
                  <div className="p-3 bg-[#0A1931]/5 text-[#0A1931] rounded-xl">
                    <TrendingUp className="h-5 w-5" />
                  </div>
                  <span className="text-[10px] font-mono font-bold uppercase text-[#D4AF37] bg-amber-50 px-2.5 py-0.5 rounded-full border border-[#D4AF37]/25">
                    Total Pool
                  </span>
                </div>
                <div className="mt-4">
                  <span className="text-xs text-slate-500 block">Total Donations Raised</span>
                  {isLoadingPublic ? (
                    <div className="h-7 w-20 bg-slate-100 animate-pulse mt-1 rounded"></div>
                  ) : (
                    <span className="font-display font-extrabold text-2xl text-slate-900 block mt-1">
                      {publicStats.totalDonations.toLocaleString()} PKR
                    </span>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
                <div className="flex justify-between items-start">
                  <div className="p-3 bg-indigo-50 text-indigo-700 rounded-xl">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <span className="text-[10px] font-mono font-bold uppercase text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                    Transfers
                  </span>
                </div>
                <div className="mt-4">
                  <span className="text-xs text-slate-500 block">Funds Applied to Poor Students</span>
                  {isLoadingPublic ? (
                    <div className="h-7 w-20 bg-slate-100 animate-pulse mt-1 rounded"></div>
                  ) : (
                    <span className="font-display font-extrabold text-2xl text-slate-900 block mt-1">
                      {publicStats.totalDisbursements.toLocaleString()} PKR
                    </span>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
                <div className="flex justify-between items-start">
                  <div className="p-3 bg-amber-50 text-amber-700 rounded-xl">
                    <User className="h-5 w-5" />
                  </div>
                  <span className="text-[10px] font-mono font-bold uppercase text-amber-600 bg-amber-50 px-2.5 py-0.5 rounded-full">
                    Sponsors
                  </span>
                </div>
                <div className="mt-4">
                  <span className="text-xs text-slate-500 block">Sadiqoon Benevolent Contributors</span>
                  {isLoadingPublic ? (
                    <div className="h-7 w-20 bg-slate-100 animate-pulse mt-1 rounded"></div>
                  ) : (
                    <span className="font-display font-extrabold text-2xl text-slate-900 block mt-1">
                      {publicStats.donorsCount} unique logs
                    </span>
                  )}
                </div>
              </div>

              {/* Integrity Indicator Percentage */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between relative overflow-hidden">
                <div>
                  <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
                    <span>Direct Utility Ratio</span>
                    <span className="font-mono font-bold text-[#D4AF37]">{disbursementRatio}%</span>
                  </div>
                  <div className="w-full bg-slate-150 rounded-full h-1.5">
                    <div className="bg-[#D4AF37] h-1.5 rounded-full" style={{ width: `${disbursementRatio}%` }}></div>
                  </div>
                </div>
                <p className="text-xs text-slate-500 leading-normal mt-4">
                  <strong>{disbursementRatio}%</strong> of donations received have been directly assigned to cover poor students' tuition bills, school uniforms and supplies.
                </p>
              </div>

            </section>

            {/* Sadiqoon Ledger Ledger Viewer Block */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              
              {/* Header inside transaction card */}
              <div className="p-6 border-b border-slate-100 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display font-black text-lg text-slate-900">
                    Sadiqoon Transparent Ledger Transactions
                  </h3>
                  <p className="text-xs text-slate-500">
                    Showing official live data synced with Sadiqoon Cloud services.
                  </p>
                </div>

                {/* Sub Tab selection */}
                <div className="flex gap-1.5 bg-slate-100 p-1.5 rounded-xl shrink-0 self-start sm:self-center">
                  <button
                    onClick={() => setLedgerSubTab("donations")}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                      ledgerSubTab === "donations" 
                        ? "bg-white text-slate-900 shadow-sm" 
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    💌 Incoming Donations ({publicDonations.length})
                  </button>
                  <button
                    onClick={() => setLedgerSubTab("disbursements")}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                      ledgerSubTab === "disbursements" 
                        ? "bg-white text-slate-900 shadow-sm" 
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    🎒 Student Aid Disbursements ({publicDisbursements.length})
                  </button>
                </div>
              </div>

              {/* Filtering + Search controls */}
              <div className="p-4 border-b border-slate-150 bg-white flex items-center justify-between gap-3">
                
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder={`Search logs inside ${ledgerSubTab}...`}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 text-xs bg-slate-100 hover:bg-slate-200/50 rounded-lg outline-none focus:ring-1 focus:ring-slate-300"
                  />
                </div>

                <button
                  onClick={fetchPublicData}
                  disabled={isLoadingPublic}
                  className="px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-600 transition-colors flex items-center gap-1 shrink-0"
                >
                  <RefreshCw className={`h-3 w-3 ${isLoadingPublic ? 'animate-spin' : ''}`} />
                  Sync Node
                </button>
              </div>

              {/* Tab 1: Donation Registry Table */}
              {ledgerSubTab === "donations" && (
                <div className="overflow-x-auto">
                  {isLoadingPublic ? (
                    <div className="p-12 text-center text-slate-400 space-y-2">
                      <RefreshCw className="h-8 w-8 animate-spin mx-auto text-[#D4AF37]" />
                      <p className="text-xs">Connecting to secure Sadiqoon records...</p>
                    </div>
                  ) : filteredDonations.length === 0 ? (
                    <div className="p-12 text-center text-slate-400">
                      <p className="text-sm font-semibold text-slate-500">No matching donations logged.</p>
                      <p className="text-xs">Adjust query string above or check in later.</p>
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-100 font-mono text-[10px] text-slate-500 uppercase tracking-wider">
                          <th className="py-3 px-6">Donor Identity</th>
                          <th className="py-3 px-6">Payment Date</th>
                          <th className="py-3 px-6">Funding Method</th>
                          <th className="py-3 px-6">Dedicated Purpose / Notes</th>
                          <th className="py-3 px-6 text-right">Funded Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                        {filteredDonations.map((don) => (
                          <tr key={don.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="py-4 px-6">
                              <div className="flex items-center gap-2">
                                <span className="h-6 w-6 rounded-full bg-amber-50 flex items-center justify-center text-[10px] font-extrabold text-[#D4AF37] border border-[#D4AF37]/25">
                                  {don.donorName.charAt(0)}
                                </span>
                                <span className="font-semibold text-slate-900">{don.donorName}</span>
                              </div>
                            </td>
                            <td className="py-4 px-6 text-slate-500 font-mono">
                              {don.date}
                            </td>
                            <td className="py-4 px-6 text-slate-500">
                              <span className="inline-block bg-slate-100 text-slate-700 text-[10px] px-2 py-0.5 rounded-md font-mono">
                                {don.paymentMethod || "Easypaisa"}
                              </span>
                            </td>
                            <td className="py-4 px-6 text-slate-600 max-w-sm">
                              {don.notes || <span className="text-slate-350 italic">No instructions noted.</span>}
                            </td>
                            <td className="py-4 px-6 text-right font-bold text-[#0A1931] font-mono text-sm">
                              {don.amount.toLocaleString()} PKR
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* Tab 2: Financial Disbursements Table (ANONYMIZED STUDENT VIEW) */}
              {ledgerSubTab === "disbursements" && (
                <div className="overflow-x-auto">
                  {isLoadingPublic ? (
                    <div className="p-12 text-center text-slate-400 space-y-2">
                      <RefreshCw className="h-8 w-8 animate-spin mx-auto text-[#D4AF37]" />
                      <p className="text-xs">Accessing educational disbursement logs...</p>
                    </div>
                  ) : filteredDisbursements.length === 0 ? (
                    <div className="p-12 text-center text-slate-400">
                      <p className="text-sm font-semibold text-slate-500">No aid disbursements matching query.</p>
                      <p className="text-xs">Adjust filtering text above or contact our administrators.</p>
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-100 font-mono text-[10px] text-slate-500 uppercase tracking-wider">
                          <th className="py-3 px-6">Disbursed Support Use</th>
                          <th className="py-3 px-6">Transferred Date</th>
                          <th className="py-3 px-6">Confidential Student Identity</th>
                          <th className="py-3 px-6">Sadiqoon Audit Notes</th>
                          <th className="py-3 px-6 text-right">Disbursed Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                        {filteredDisbursements.map((disb) => (
                          <tr key={disb.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="py-4 px-6 font-semibold text-slate-950">
                              <span className="text-slate-900 block">{disb.purpose}</span>
                            </td>
                            <td className="py-4 px-6 text-slate-500 font-mono">
                              {disb.date}
                            </td>
                            <td className="py-4 px-6">
                              <div className="flex items-center gap-1.5 text-slate-500 select-none">
                                <Shield className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                <span className="bg-slate-100 text-slate-700 font-mono text-[9px] px-1.5 py-0.5 rounded font-bold">
                                  {disb.recipientName || "[Anonymized for Privacy]"}
                                </span>
                              </div>
                            </td>
                            <td className="py-4 px-6 text-slate-500 italic max-w-xs">
                              {disb.notes || <span className="text-slate-300">N/A</span>}
                            </td>
                            <td className="py-4 px-6 text-right font-bold text-indigo-700 font-mono text-sm">
                              {disb.amount.toLocaleString()} PKR
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* Informative warning note inside the card */}
              <div className="p-4 bg-amber-50/60 border-t border-slate-100 text-xs text-amber-850 flex items-start gap-2.5">
                <Info className="h-4.5 w-4.5 text-amber-700 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>Notice respecting student confidentiality:</strong> In compliance with humanitarian privacy protocols and donor requirements, individual student identity names are securely redacted from this public portal representation (e.g. they show as <code>{"[Anonymized for Privacy]"}</code>). The unredacted audit details remain securely logged and signed inside the local database file accessible only to validated Sadiqoon Foundation administration panels.
                </p>
              </div>

            </section>

          </div>
        )}


        {/* ================================== ADMIN MODULE ================================== */}
        {activeTab === "admin" && (
          <div className="space-y-10 animate-fade-in">
            
            {/* If Not Unlocked, Show simple Pin code box */}
            {!isAuthorized ? (
              <div className="max-w-md mx-auto bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden p-6 sm:p-8 space-y-6">
                
                <div className="text-center space-y-2">
                  <div className="h-12 w-12 rounded-2xl bg-slate-900 text-amber-400 flex items-center justify-center mx-auto shadow-md">
                    <Lock className="h-6 w-6" />
                  </div>
                  <h2 className="font-display font-black text-xl text-slate-900">
                    Sadiqoon Access Administration
                  </h2>
                  <p className="text-xs text-slate-500 leading-normal">
                    Please key in the Sadiqoon Authorized Administrator Access PIN code to view unredacted logs and perform audit adjustments.
                  </p>
                </div>

                <form onSubmit={handleAdminAuth} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-500 font-semibold block">Admin Pin Code</label>
                    <input
                      type="password"
                      placeholder="••••"
                      value={adminPinInput}
                      onChange={(e) => setAdminPinInput(e.target.value)}
                      className="w-full text-center tracking-widest text-lg font-mono font-bold p-3 bg-slate-100 hover:bg-slate-200/50 border border-slate-200 rounded-xl outline-none focus:ring-1 focus:ring-slate-400 placeholder:text-slate-400"
                    />
                  </div>

                  {authError && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl tracking-wide shadow transition-colors block"
                  >
                    Unlock Administration Panel
                  </button>
                </form>



              </div>
            ) : (
              
              // ============= ADMIN IS AUTHORIZED MODULE =============
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* Form column (4 wide) */}
                <div className="lg:col-span-4 space-y-6">

                  {/* Panel logout quick links */}
                  <div className="bg-slate-900 text-white rounded-2xl p-5 border border-slate-800 flex justify-between items-center shadow">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase tracking-widest block font-mono font-extrabold">Authenticated</span>
                      <span className="text-xs text-white font-bold block">Sadiqoon Administrator</span>
                    </div>
                    
                    <button
                      onClick={handleLogout}
                      className="p-2 bg-slate-800 text-slate-300 hover:text-white hover:bg-red-950 rounded-lg text-xs"
                      title="Lock panel and exit session"
                    >
                      <LogOut className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Offline Accounting & Export Section */}
                  <div id="offline-accounting-exporter" className="bg-gradient-to-br from-[#0A1931] to-[#152e55] text-white rounded-2xl p-5 border border-[#D4AF37]/30 shadow-md space-y-4">
                    <div className="flex items-center gap-2.5 border-b border-white/10 pb-2.5">
                      <div className="p-1.5 bg-[#D4AF37]/10 text-[#D4AF37] rounded-lg shrink-0 border border-[#D4AF37]/20">
                        <FileSpreadsheet className="h-4.5 w-4.5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-white">
                          Offline Accounting
                        </h4>
                        <p className="text-[10px] text-slate-300">
                          Export complete audit trails of ledger records.
                        </p>
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <button
                        onClick={downloadFullLedgerCSV}
                        className="w-full flex items-center justify-between p-2.5 bg-white/5 hover:bg-[#D4AF37]/15 active:bg-white/10 text-xs font-semibold rounded-lg text-left transition-colors text-[#D4AF37] border border-[#D4AF37]/25"
                        title="Download standard double-entry unified ledger for CSV spreadsheet utility"
                      >
                        <span className="flex items-center gap-2">
                          <Download className="h-3.5 w-3.5 text-[#D4AF37]" />
                          <span>Full Unified Ledger CSV</span>
                        </span>
                        <span className="text-[9px] bg-[#D4AF37]/10 text-[#D4AF37] px-2 py-0.5 rounded font-mono">
                          {((adminState?.donations.length || 0) + (adminState?.disbursements.length || 0))} rows
                        </span>
                      </button>
                      
                      <button
                        onClick={downloadDonationsCSV}
                        className="w-full flex items-center justify-between p-2.5 bg-white/5 hover:bg-slate-800 active:bg-white/10 text-xs rounded-lg text-left transition-colors text-slate-300"
                        title="Export standard donor ledger only"
                      >
                        <span className="flex items-center gap-2">
                          <Download className="h-3.5 w-3.5" />
                          <span>Donations Registry CSV</span>
                        </span>
                        <span className="text-[9px] bg-white/15 text-slate-300 px-2 py-0.5 rounded font-mono">
                          {(adminState?.donations.length || 0)} rows
                        </span>
                      </button>
                      
                      <button
                        onClick={downloadDisbursementsCSV}
                        className="w-full flex items-center justify-between p-2.5 bg-white/5 hover:bg-slate-800 active:bg-white/10 text-xs rounded-lg text-left transition-colors text-slate-300"
                        title="Export confidential student distribution registry only"
                      >
                        <span className="flex items-center gap-2">
                          <Download className="h-3.5 w-3.5" />
                          <span>Disbursements Audit CSV</span>
                        </span>
                        <span className="text-[9px] bg-white/15 text-slate-300 px-2 py-0.5 rounded font-mono">
                          {(adminState?.disbursements.length || 0)} rows
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Admin Module Form Anchor 1: ADD DONATION */}
                  <div id="donation-form-anchor" className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
                    
                    <div className="flex items-center justify-between border-b border-slate-150 pb-3">
                      <h4 className="font-display font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                        <Plus className="h-4.5 w-4.5 text-[#D4AF37]" />
                        {isDonationEditMode ? "Modify Donor Log" : "Log New Donation"}
                      </h4>
                      {isDonationEditMode && (
                        <button
                          onClick={cancelDonationEdit}
                          className="text-[10px] text-slate-400 hover:text-slate-600 font-bold"
                        >
                          Cancel Editing
                        </button>
                      )}
                    </div>

                    <form onSubmit={handleSaveDonation} className="space-y-4 text-xs font-sans">
                      
                      <div className="space-y-1">
                        <label className="text-slate-500 font-semibold block">Donor Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Sister Zainab Moosvi"
                          value={donationForm.donorName}
                          onChange={(e) => setDonationForm({ ...donationForm, donorName: e.target.value })}
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-slate-500 font-semibold block">Amount (PKR) *</label>
                          <input
                            type="number"
                            required
                            min="1"
                            placeholder="Amount in PKR"
                            value={donationForm.amount}
                            onChange={(e) => setDonationForm({ ...donationForm, amount: e.target.value })}
                            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-slate-500 font-semibold block">Date received *</label>
                          <input
                            type="date"
                            required
                            value={donationForm.date}
                            onChange={(e) => setDonationForm({ ...donationForm, date: e.target.value })}
                            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-slate-500 font-semibold block">Payment Method *</label>
                        <select
                          value={donationForm.paymentMethod}
                          onChange={(e) => setDonationForm({ ...donationForm, paymentMethod: e.target.value })}
                          className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-medium text-slate-700"
                        >
                          <option value="Easypaisa">Easypaisa</option>
                          <option value="JazzCash">JazzCash</option>
                          <option value="Direct Cash">Direct Cash</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-slate-500 font-semibold block">Notes / Intent for Aid</label>
                        <textarea
                          placeholder="Allocated for laptops, books, or generic pool allocation instructions..."
                          rows={2}
                          value={donationForm.notes}
                          onChange={(e) => setDonationForm({ ...donationForm, notes: e.target.value })}
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                        ></textarea>
                      </div>

                      {donationFormError && (
                        <p className="text-red-700 text-[11px] font-semibold">{donationFormError}</p>
                      )}

                      <button
                        type="submit"
                        className="w-full py-2.5 bg-[#0A1931] hover:bg-[#122b51] border border-[#D4AF37]/30 text-white font-bold rounded-lg tracking-wide transition-colors"
                      >
                        {isDonationEditMode ? "Update Donation Log" : "Commit Donation"}
                      </button>

                    </form>

                  </div>

                  {/* Admin Module Form Anchor 2: ADD DISBURSEMENT */}
                  <div id="disbursement-form-anchor" className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
                    
                    <div className="flex items-center justify-between border-b border-slate-150 pb-3">
                      <h4 className="font-display font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                        <Plus className="h-4.5 w-4.5 text-[#D4AF37]" />
                        {isDisbursementEditMode ? "Modify Student Aid Entry" : "Log Aid Disbursed to Student"}
                      </h4>
                      {isDisbursementEditMode && (
                        <button
                          onClick={cancelDisbursementEdit}
                          className="text-[10px] text-slate-400 hover:text-slate-600 font-bold"
                        >
                          Cancel Editing
                        </button>
                      )}
                    </div>

                    <form onSubmit={handleSaveDisbursement} className="space-y-4 text-xs font-sans">
                      
                      <div className="space-y-1">
                        <label className="text-slate-500 font-semibold block">Confidential Student Identity Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Zainab Fatimah (Grade 10, Government High School)"
                          value={disbursementForm.recipientName}
                          onChange={(e) => setDisbursementForm({ ...disbursementForm, recipientName: e.target.value })}
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                        />
                        <p className="text-[10px] text-indigo-600">
                          * Keep tracks of the student. <strong>This is censored from the general user view</strong>.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-slate-500 font-semibold block">Amount Sent (PKR) *</label>
                          <input
                            type="number"
                            required
                            min="1"
                            placeholder="PKR Amount"
                            value={disbursementForm.amount}
                            onChange={(e) => setDisbursementForm({ ...disbursementForm, amount: e.target.value })}
                            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-slate-500 font-semibold block">Date Disbursed *</label>
                          <input
                            type="date"
                            required
                            value={disbursementForm.date}
                            onChange={(e) => setDisbursementForm({ ...disbursementForm, date: e.target.value })}
                            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-slate-500 font-semibold block">Disbursed Support Use (Category/Purpose) *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Annual Admissions Fees, Scientific textbooks, winter sweaters"
                          value={disbursementForm.purpose}
                          onChange={(e) => setDisbursementForm({ ...disbursementForm, purpose: e.target.value })}
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-slate-500 font-semibold block">Audit Notes (Optional description)</label>
                        <textarea
                          placeholder="e.g. Paid directly to student's academic board cashier desk."
                          rows={2}
                          value={disbursementForm.notes}
                          onChange={(e) => setDisbursementForm({ ...disbursementForm, notes: e.target.value })}
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                        ></textarea>
                      </div>

                      {disbursementFormError && (
                        <p className="text-red-700 text-[11px] font-semibold">{disbursementFormError}</p>
                      )}

                      <button
                        type="submit"
                        className="w-full py-2.5 bg-[#0A1931] hover:bg-[#122b51] border border-[#D4AF37]/30 text-white font-bold rounded-lg tracking-wide transition-colors"
                      >
                        {isDisbursementEditMode ? "Update Aid Log" : "Log Aid Disbursed"}
                      </button>

                    </form>

                  </div>

                </div>

                {/* Ledger modification tables column (8 wide) */}
                <div className="lg:col-span-8 space-y-8">
                  
                  {/* Ledger section 1: Received Donations Management */}
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="p-4 bg-slate-55 border-b border-slate-150 flex justify-between items-center bg-slate-50">
                      <div>
                        <h4 className="font-display font-extrabold text-sm text-slate-900">
                          Received Donations Registry List
                        </h4>
                        <p className="text-[10px] text-slate-500">
                          Verify, modify, or delete incoming donor statistics.
                        </p>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      {!adminState || adminState.donations.length === 0 ? (
                        <p className="text-center text-xs p-6 text-slate-400">No donations registered inside database yet.</p>
                      ) : (
                        <table className="w-full text-left font-sans text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-100 font-mono text-[9px] text-slate-500 uppercase">
                              <th className="py-2.5 px-4 font-bold">Donor</th>
                              <th className="py-2.5 px-4 font-bold">Date</th>
                              <th className="py-2.5 px-4 font-bold">Method</th>
                              <th className="py-2.5 px-4 font-bold text-right">Sum PKR</th>
                              <th className="py-2.5 px-4 font-bold text-center">Audit Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {adminState.donations.map((don) => (
                              <tr key={don.id} className="hover:bg-slate-50/70 transition-colors">
                                <td className="py-3 px-4 font-semibold text-slate-900 font-sans">{don.donorName}</td>
                                <td className="py-3 px-4 font-mono text-slate-500">{don.date}</td>
                                <td className="py-3 px-4 text-slate-500 font-mono text-[10px]">{don.paymentMethod}</td>
                                <td className="py-3 px-4 text-right font-bold text-[#0A1931] font-mono">{don.amount} PKR</td>
                                <td className="py-3 px-4 text-center">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button
                                      onClick={() => startEditDonation(don)}
                                      className="p-1 text-slate-500 hover:text-[#D4AF37] hover:bg-amber-50 rounded"
                                      title="Edit Donation entry details"
                                    >
                                      <Edit3 className="h-4 w-4" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteDonation(don.id)}
                                      className="p-1 text-slate-500 hover:text-red-700 hover:bg-slate-100 rounded"
                                      title="Delete donation registry record"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>

                  {/* Ledger section 2: Disbursed Student Aid Management UNREDACTED VIEW */}
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="p-4 bg-slate-55 border-b border-slate-150 flex justify-between items-center bg-slate-50">
                      <div>
                        <h4 className="font-display font-extrabold text-sm text-slate-900 flex items-center gap-1">
                          Disbursed Student Aid List <Shield className="h-3.5 w-3.5 text-indigo-600" />
                        </h4>
                        <p className="text-[10px] text-slate-500">
                          Uncensored view showing actual student names logged for internal audits.
                        </p>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      {!adminState || adminState.disbursements.length === 0 ? (
                        <p className="text-center text-xs p-6 text-slate-400">No disbursements recorded inside databases yet.</p>
                      ) : (
                        <table className="w-full text-left font-sans text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-100 font-mono text-[9px] text-slate-500 uppercase">
                              <th className="py-2.5 px-4 font-bold">Uncensored Student Name</th>
                              <th className="py-2.5 px-4 font-bold">Category Support Use</th>
                              <th className="py-2.5 px-4 font-bold">Date Sent</th>
                              <th className="py-2.5 px-4 font-bold text-right">Sum PKR</th>
                              <th className="py-2.5 px-4 font-bold text-center">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {adminState.disbursements.map((disb) => (
                              <tr key={disb.id} className="hover:bg-slate-50/70 transition-colors">
                                <td className="py-3 px-4 font-bold text-indigo-900 bg-indigo-50/30">
                                  <div className="flex items-center gap-1.5">
                                    <Eye className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                                    <span>{disb.recipientName}</span>
                                  </div>
                                </td>
                                <td className="py-3 px-4 font-semibold text-slate-800">{disb.purpose}</td>
                                <td className="py-3 px-4 text-slate-500 font-mono">{disb.date}</td>
                                <td className="py-3 px-4 text-right font-bold font-mono text-indigo-700">{disb.amount} PKR</td>
                                <td className="py-3 px-4 text-center">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button
                                      onClick={() => startEditDisbursement(disb)}
                                      className="p-1 text-slate-500 hover:text-[#D4AF37] hover:bg-amber-50 rounded"
                                      title="Modify disbursement parameters"
                                    >
                                      <Edit3 className="h-4 w-4" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteDisbursement(disb.id)}
                                      className="p-1 text-slate-500 hover:text-red-750 hover:bg-slate-100 rounded"
                                      title="Delete disbursement record"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>

                  {/* System configurations cards */}
                  <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
                    
                    <div>
                      <h4 className="font-semibold text-xs text-slate-800 uppercase tracking-wider font-mono">
                        Safety & Security Keys
                      </h4>
                      <p className="text-[10px] text-slate-500">
                        Update the authorized admin PIN for access limits.
                      </p>
                    </div>

                    <form onSubmit={handleUpdatePin} className="space-y-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="password"
                          placeholder="Set new PIN"
                          value={newPin}
                          onChange={(e) => setNewPin(e.target.value)}
                          className="flex-1 p-2 text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none"
                        />
                        <button
                          type="submit"
                          className="bg-slate-900 text-white font-bold py-2 px-3 rounded-lg text-xs"
                        >
                          Set PIN
                        </button>
                      </div>
                      {pinChangeSuccess && (
                        <p className="text-[10px] font-semibold text-[#0A1931] bg-amber-50/70 border border-[#D4AF37]/25 p-2 rounded">
                          {pinChangeSuccess}
                        </p>
                      )}
                    </form>

                  </div>

                </div>

              </div>
            )}

          </div>
        )}

      </main>

      {/* Modern footer */}
      <footer className="bg-white border-t border-slate-200 py-10 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded bg-slate-100 flex items-center justify-center text-[#D4AF37]">
              <Heart className="h-5 w-5 fill-current" />
            </div>
            <div>
              <p className="font-extrabold text-slate-900 block tracking-wider uppercase font-mono text-[10px]">
                Sadiqoon Education Trust
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">&copy; 2026 Sadiqoon Association. Generous, transparent, sincere educational empowerment.</p>
            </div>
          </div>

          <div className="flex items-center gap-4 font-mono text-[10px]">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#D4AF37] animate-pulse"></span> Active Cloud Run Node
            </span>
            <span>|</span>
            <button 
              onClick={() => {
                setActiveTab("admin");
                document.documentElement.scrollTop = 0;
              }}
              className="hover:underline font-semibold"
            >
              Staff Portal Login
            </button>
          </div>
        </div>
      </footer>

    </div>
  );
}
