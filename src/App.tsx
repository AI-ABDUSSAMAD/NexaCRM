import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowRight, BadgeCheck, BarChart3, Bell, BriefcaseBusiness, Building2, CalendarDays,
  CheckCircle2, CheckSquare2, ChevronDown, CircleDollarSign, Clock3, Download, Eye, EyeOff,
  FileText, Filter, Fingerprint, Gauge, HeartPulse, KeyRound, Laptop, LayoutDashboard, ListFilter,
  LockKeyhole, LogOut, Mail, Menu, MoreHorizontal, Moon, Plus, RefreshCw, Search, Settings, Shield, ShieldCheck,
  Sparkles, Sun, Target, TrendingUp, UserCog, UserPlus, UsersRound, X
} from "lucide-react";
import {
  getNexaAuthErrorMessage,
  onNexaPasswordRecovery,
  requestNexaPasswordReset,
  restoreNexaSession,
  signInNexa,
  signOutNexa,
  signUpNexa,
  updateNexaPassword,
  validateEmailAddress,
  validateSignInCredentials,
  validateSignUpCredentials,
  type NexaCredentialErrors
} from "./lib/auth";

type Errors = NexaCredentialErrors;
type AuthMode = "sign_in" | "sign_up" | "forgot_password" | "change_password";
type PageKey = "dashboard" | "leads" | "contacts" | "companies" | "deals" | "tasks";
type AccountType = "owner_admin" | "company_admin" | "user";
type AccessScope = "platform" | "organization" | "assigned";
type BusinessModel = "b2b" | "b2c" | "hybrid";

type AccountConfig = {
  type: AccountType;
  shortLabel: string;
  title: string;
  role: string;
  scope: AccessScope;
  workspace: string;
  description: string;
  initials: string;
};

const BUSINESS_MODEL_META: Record<BusinessModel, { label: string; short: string; description: string; companiesEnabled: boolean }> = {
  b2b: { label: "B2B", short: "Business customers", description: "Sell to organizations. People are contacts inside business accounts.", companiesEnabled: true },
  b2c: { label: "B2C", short: "Individual customers", description: "Sell directly to people. The Business Accounts module is disabled.", companiesEnabled: false },
  hybrid: { label: "B2B + B2C", short: "Mixed customers", description: "Serve both individual people and business organizations in one CRM.", companiesEnabled: true },
};


const ACCOUNT_CONFIG: Record<AccountType, AccountConfig> = {
  owner_admin: {
    type: "owner_admin",
    shortLabel: "Owner Admin",
    title: "NexaCRM Owner Admin",
    role: "Platform Owner Admin",
    scope: "platform",
    workspace: "NexaCRM Platform Console",
    description: "Owns the CRM SaaS platform and manages customer organizations, platform users, security and subscription operations.",
    initials: "NO"
  },
  company_admin: {
    type: "company_admin",
    shortLabel: "Company Admin",
    title: "Company Administrator",
    role: "Organization Admin",
    scope: "organization",
    workspace: "Northstar Labs",
    description: "Administers one customer organization, its users, roles, CRM records, workflows, reports and security settings.",
    initials: "NA"
  },
  user: {
    type: "user",
    shortLabel: "Normal User",
    title: "CRM Team User",
    role: "Sales Executive",
    scope: "assigned",
    workspace: "Northstar Labs",
    description: "Works on assigned leads, deals, activities and follow-ups using permissions granted by the company administrator.",
    initials: "RS"
  }
};

export default function App() {
  const [dark, setDark] = useState(false);
  const [accountType, setAccountType] = useState<AccountType>("company_admin");
  const [businessModel, setBusinessModel] = useState<BusinessModel>("hybrid");
  const account = ACCOUNT_CONFIG[accountType];
  const [authMode, setAuthMode] = useState<AuthMode>("sign_in");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(() => Boolean(localStorage.getItem("nexacrm.rememberedEmail")));
  const [trustDevice, setTrustDevice] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(() => localStorage.getItem("nexacrm.rememberedEmail") ?? "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authSuccess, setAuthSuccess] = useState("");
  const [mfaOpen, setMfaOpen] = useState(false);
  const [otp, setOtp] = useState("");
  const [signedIn, setSignedIn] = useState(false);

  const otpValid = useMemo(() => /^\d{6}$/.test(otp), [otp]);

  useEffect(() => {
    let active = true;
    const recoveryUrl =
      window.location.hash.includes("type=recovery") ||
      window.location.search.includes("type=recovery");

    const unsubscribeRecovery = onNexaPasswordRecovery(() => {
      if (!active) return;
      setAuthMode("change_password");
      setAuthError("");
      setAuthSuccess("");
      setPassword("");
      setConfirmPassword("");
      setSignedIn(false);
    });

    if (recoveryUrl) {
      setAuthMode("change_password");
    } else {
      restoreNexaSession()
        .then(context => {
          if (!active || !context) return;
          setEmail(context.email);
          setAccountType(context.accountType);
          setBusinessModel(context.businessModel);
          setSignedIn(true);
        })
        .catch(error => {
          console.error("Unable to restore Supabase session:", error);
        });
    }

    return () => {
      active = false;
      unsubscribeRecovery();
    };
  }, []);

  function switchAuthMode(next: AuthMode) {
    setAuthMode(next);
    setErrors({});
    setAuthError("");
    setAuthSuccess("");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
  }

  function handleRememberChange(checked: boolean) {
    setRemember(checked);
    if (!checked) {
      localStorage.removeItem("nexacrm.rememberedEmail");
    }
  }

  function validate() {
    const next =
      authMode === "sign_in"
        ? validateSignInCredentials(email, password)
        : authMode === "sign_up"
          ? validateSignUpCredentials(fullName, email, password, confirmPassword)
          : authMode === "forgot_password"
            ? validateEmailAddress(email)
            : validateSignUpCredentials("Password reset", "reset@nexacrm.local", password, confirmPassword);

    const visibleErrors =
      authMode === "change_password"
        ? { password: next.password, confirmPassword: next.confirmPassword }
        : next;

    setErrors(visibleErrors);
    return Object.values(visibleErrors).every(value => !value);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setAuthError("");
    setAuthSuccess("");

    try {
      if (authMode === "sign_up") {
        const result = await signUpNexa(
          fullName,
          email,
          password,
          confirmPassword
        );

        setEmail(result.email);
        setPassword("");
        setConfirmPassword("");
        setFullName("");
        setAuthMode("sign_in");
        setAuthSuccess(
          result.emailConfirmationRequired
            ? "Account created. Check your email to confirm your address, then sign in."
            : "Account created successfully. You can now sign in."
        );
        return;
      }

      if (authMode === "forgot_password") {
        const normalizedEmail = await requestNexaPasswordReset(email);
        setEmail(normalizedEmail);
        setAuthSuccess("Password reset link sent. Check your email and open the link to choose a new password.");
        return;
      }

      if (authMode === "change_password") {
        await updateNexaPassword(password, confirmPassword);
        setPassword("");
        setConfirmPassword("");
        setAuthMode("sign_in");
        setAuthSuccess("Password updated successfully. Sign in with your new password.");
        window.history.replaceState({}, document.title, window.location.pathname);
        return;
      }

      const context = await signInNexa(email.trim(), password);
      const normalizedEmail = context.email.trim().toLowerCase();

      if (remember) {
        localStorage.setItem("nexacrm.rememberedEmail", normalizedEmail);
      } else {
        localStorage.removeItem("nexacrm.rememberedEmail");
      }

      setEmail(context.email);
      setAccountType(context.accountType);
      setBusinessModel(context.businessModel);
      setPassword("");
      setSignedIn(true);
    } catch (error) {
      setAuthError(
        getNexaAuthErrorMessage(
          error,
          authMode === "sign_up"
            ? "Unable to create your NexaCRM account."
            : authMode === "forgot_password"
              ? "Unable to send the password reset email."
              : authMode === "change_password"
                ? "Unable to update your password."
                : "Unable to sign in to NexaCRM."
        )
      );
    } finally {
      setLoading(false);
    }
  }

  if (signedIn) {
    return (
      <CRMWorkspace
        dark={dark}
        account={account}
        userEmail={email}
        trustedDevice={trustDevice}
        businessModel={businessModel}
        setBusinessModel={setBusinessModel}
        onToggleTheme={() => setDark(v => !v)}
        onLogout={() => { void signOutNexa().finally(() => { setSignedIn(false); setOtp(""); setPassword(""); if (!remember) setEmail(""); }); }}
      />
    );
  }

  return (
    <main className={dark ? "app dark" : "app"}>
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className="topbar">
        <a className="brand" href="#" aria-label="NexaCRM home">
          <span className="brand-mark"><Sparkles size={20} /></span>
          <span>NexaCRM</span>
        </a>
        <button className="icon-button" onClick={() => setDark(v => !v)} aria-label="Toggle theme">
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </header>

      <section className="auth-layout auth-layout-role">
        <aside className="hero-panel">
          <div className="hero-copy">
            <span className="eyebrow"><ShieldCheck size={16} /> Multi-tenant CRM access</span>
            <h1>One CRM,<span> built around every customer relationship.</span></h1>
            <p className="hero-description">
              Manage leads, contacts, companies, deals and follow-ups from one focused workspace while NexaCRM keeps access and tenant data securely separated.
            </p>
            <div className="feature-grid role-feature-grid">
              <article className="mini-card glass"><div className="mini-icon"><Building2 size={20}/></div><div><strong>Tenant isolation</strong><span>Customer-company data stays separated by organization.</span></div></article>
              <article className="mini-card glass"><div className="mini-icon"><UserCog size={20}/></div><div><strong>RBAC + record scope</strong><span>Role permissions and record ownership are enforced independently.</span></div></article>
              <article className="mini-card glass"><div className="mini-icon"><Activity size={20}/></div><div><strong>Auditable access</strong><span>Login, role changes, exports and sensitive actions can be logged.</span></div></article>
            </div>
          </div>
        </aside>

        <section className="form-panel role-form-panel">
          <div className="login-card role-login-card">
            {authMode !== "forgot_password" && authMode !== "change_password" && (
              <div className="auth-mode-selector compact" aria-label="Authentication mode">
                <button
                  type="button"
                  className={authMode === "sign_in" ? "auth-mode-button active" : "auth-mode-button"}
                  onClick={() => switchAuthMode("sign_in")}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  className={authMode === "sign_up" ? "auth-mode-button active" : "auth-mode-button"}
                  onClick={() => switchAuthMode("sign_up")}
                >
                  Sign up
                </button>
              </div>
            )}

            <div className="login-heading">
              <span className="mobile-logo"><span className="brand-mark"><Sparkles size={18}/></span>NexaCRM</span>
              <span className="eyebrow"><LockKeyhole size={15}/>{
                authMode === "sign_up"
                  ? "Create account"
                  : authMode === "forgot_password"
                    ? "Account recovery"
                    : authMode === "change_password"
                      ? "Choose new password"
                      : "Secure access"
              }</span>
              <h2>{
                authMode === "sign_up"
                  ? "Create your NexaCRM account"
                  : authMode === "forgot_password"
                    ? "Forgot your password?"
                    : authMode === "change_password"
                      ? "Set a new password"
                      : "Welcome back"
              }</h2>
              <p>{
                authMode === "sign_up"
                  ? "Create your secure NexaCRM identity."
                  : authMode === "forgot_password"
                    ? "Enter your account email and we’ll send you a secure reset link."
                    : authMode === "change_password"
                      ? "Choose a strong new password for your NexaCRM account."
                      : "Sign in with your NexaCRM email and password."
              }</p>
            </div>

            <form onSubmit={submit} noValidate>
              {authMode === "sign_up" && <>
                <label className="field-label" htmlFor="fullName">Full name</label>
                <div className={errors.fullName ? "input-shell invalid" : "input-shell"}>
                  <UserPlus size={18}/>
                  <input
                    id="fullName"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={e => {
                      setFullName(e.target.value);
                      setErrors(x => ({...x,fullName:undefined}));
                      setAuthError("");
                    }}
                    placeholder="Your full name"
                  />
                </div>
                {errors.fullName && <p className="field-error">{errors.fullName}</p>}
              </>}

              {authMode !== "change_password" && <>
                <label className="field-label" htmlFor="email">Work email</label>
                <div className={errors.email ? "input-shell invalid" : "input-shell"}>
                  <Mail size={18}/>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={e => {
                      setEmail(e.target.value);
                      setErrors(x => ({...x,email:undefined}));
                      setAuthError("");
                    }}
                    placeholder="you@company.com"
                  />
                </div>
                {errors.email && <p className="field-error">{errors.email}</p>}
              </>}

              {(authMode === "sign_in" || authMode === "sign_up" || authMode === "change_password") && <>
                <div className="label-row">
                  <label className="field-label" htmlFor="password">
                    {authMode === "change_password" ? "New password" : "Password"}
                  </label>
                  {authMode === "sign_in" && (
                    <button className="text-link-button" type="button" onClick={() => switchAuthMode("forgot_password")}>
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className={errors.password ? "input-shell invalid" : "input-shell"}>
                  <KeyRound size={18}/>
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={authMode === "sign_in" ? "current-password" : "new-password"}
                    value={password}
                    onChange={e => {
                      setPassword(e.target.value);
                      setErrors(x => ({...x,password:undefined,confirmPassword:undefined}));
                      setAuthError("");
                    }}
                    placeholder={authMode === "sign_in" ? "Enter your password" : "Create a strong password"}
                  />
                  <button className="inline-icon" type="button" onClick={() => setShowPassword(v => !v)} aria-label="Toggle password visibility">
                    {showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}
                  </button>
                </div>
                {errors.password && <p className="field-error">{errors.password}</p>}
                {authMode !== "sign_in" && !errors.password && (
                  <p className="password-hint">Use 8+ characters with uppercase, lowercase, number and special character.</p>
                )}
              </>}

              {(authMode === "sign_up" || authMode === "change_password") && <>
                <label className="field-label" htmlFor="confirmPassword">Confirm password</label>
                <div className={errors.confirmPassword ? "input-shell invalid" : "input-shell"}>
                  <KeyRound size={18}/>
                  <input
                    id="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={e => {
                      setConfirmPassword(e.target.value);
                      setErrors(x => ({...x,confirmPassword:undefined}));
                      setAuthError("");
                    }}
                    placeholder="Re-enter your password"
                  />
                </div>
                {errors.confirmPassword && <p className="field-error">{errors.confirmPassword}</p>}
              </>}

              {authMode === "sign_in" && (
                <div className="login-options-stack">
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={e => handleRememberChange(e.target.checked)}
                    />
                    <span>Remember my email on this browser</span>
                  </label>
                </div>
              )}

              <button className="primary-button" type="submit" disabled={loading}>
                {loading
                  ? <><span className="spinner"/>{
                      authMode === "sign_up"
                        ? "Creating account..."
                        : authMode === "forgot_password"
                          ? "Sending reset link..."
                          : authMode === "change_password"
                            ? "Updating password..."
                            : "Signing in..."
                    }</>
                  : <>{
                      authMode === "sign_up"
                        ? "Create account"
                        : authMode === "forgot_password"
                          ? "Send reset link"
                          : authMode === "change_password"
                            ? "Update password"
                            : "Sign in securely"
                    }<ArrowRight size={18}/></>}
              </button>
            </form>

            {authError && <div className="auth-message auth-message-error" role="alert">{authError}</div>}
            {authSuccess && <div className="auth-message auth-message-success" role="status"><CheckCircle2 size={17}/><span>{authSuccess}</span></div>}

            {authMode === "forgot_password" && (
              <button className="auth-switch-button" type="button" onClick={() => switchAuthMode("sign_in")}>
                Back to sign in
              </button>
            )}

            {authMode === "change_password" && (
              <button className="auth-switch-button" type="button" onClick={() => switchAuthMode("sign_in")}>
                Cancel and return to sign in
              </button>
            )}
          </div>
          <footer><span>© 2026 NexaCRM</span><a href="#">Privacy</a><a href="#">Security</a><a href="#">Help</a></footer>
        </section>
      </section>

      {mfaOpen && <div className="modal-backdrop"><section className="mfa-modal glass" role="dialog" aria-modal="true">
        <button className="modal-close" onClick={() => { setMfaOpen(false); setOtp(""); }} aria-label="Close">×</button>
        <div className="mfa-icon"><ShieldCheck size={25}/></div>
        <span className="eyebrow">Identity verification</span>
        <h3>{account.shortLabel} MFA</h3>
        <p>{accountType === "user" ? "Your company policy requires MFA for this demo account." : "Privileged administrative access requires a second verification step."}</p>
        <div className="mfa-account-context">
          <div><Mail size={15}/><span>{email}</span></div>
          <div><UserCog size={15}/><span>{account.role}</span></div>
          <div><Building2 size={15}/><span>{account.scope === "platform" ? "NexaCRM platform scope" : account.workspace}</span></div>
        </div>
        <input className="otp-input" inputMode="numeric" maxLength={6} value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g,""))} placeholder="000000" autoFocus/>
        <button className="primary-button" type="button" disabled={!otpValid} onClick={() => { setMfaOpen(false); setSignedIn(true); }}>Verify and open dashboard<ArrowRight size={18}/></button>
      </section></div>}
    </main>
  );
}

type WorkspaceProps = { dark: boolean; account: AccountConfig; userEmail: string; trustedDevice: boolean; businessModel: BusinessModel; setBusinessModel: (model: BusinessModel) => void; onToggleTheme: () => void; onLogout: () => void };

function CRMWorkspace({ dark, account, userEmail, trustedDevice, businessModel, setBusinessModel, onToggleTheme, onLogout }: WorkspaceProps) {
  const [mobileNav, setMobileNav] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [page, setPage] = useState<PageKey>("dashboard");
  const [toast, setToast] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const isOwner = account.type === "owner_admin";
  const isCompanyAdmin = account.type === "company_admin";
  const isUser = account.type === "user";
  const modelMeta = BUSINESS_MODEL_META[businessModel];
  const hasBusinessAccounts = modelMeta.companiesEnabled;
  const displayName = isOwner ? "NexaCRM Owner" : isCompanyAdmin ? "Northstar Admin" : "Rahul Sharma";

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  }

  function navigate(next: PageKey) {
    if (isOwner && next !== "dashboard") {
      notify("Platform Owner Admin stays in the platform console. Open a tenant deliberately before accessing its CRM records.");
      return;
    }
    if (next === "companies" && !hasBusinessAccounts) {
      notify("Business Accounts are disabled for B2C organizations. People are managed through Contacts instead.");
      setPage("contacts");
      return;
    }
    setPage(next);
    setMobileNav(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function scrollToSection(id: string) {
    setMobileNav(false);
    setPage("dashboard");
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 40);
  }

  const topTitle = isOwner ? "NexaCRM Platform Console" : isCompanyAdmin ? `${account.workspace} CRM Admin` : "My CRM Workspace";
  const topKicker = isOwner ? "Platform owner / multi-tenant overview" : isCompanyAdmin ? `Organization / ${account.workspace} / ${modelMeta.label}` : `User / ${account.workspace} / ${account.role} / ${modelMeta.label}`;

  return <main className={`${dark ? "dashboard-app dark" : "dashboard-app"}${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
    <aside className={`${mobileNav ? "dashboard-sidebar open" : "dashboard-sidebar"}${sidebarCollapsed ? " collapsed" : ""}`}>
      <div className="dashboard-brand-row">
        <button className="brand brand-button" onClick={() => navigate("dashboard")}><span className="brand-mark"><Sparkles size={19}/></span><span className="sidebar-label">NexaCRM</span></button>
        <button className="sidebar-close" onClick={() => setMobileNav(false)}><X size={20}/></button>
      </div>
      <button
        className="sidebar-collapse-button"
        type="button"
        onClick={() => setSidebarCollapsed(v => !v)}
        aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        <Menu size={17}/>
        <span className="sidebar-label">{sidebarCollapsed ? "Expand" : "Collapse"}</span>
      </button>

      <nav className="dashboard-nav">
        <span className="nav-section">{isOwner ? "Platform" : "Workspace"}</span>
        <NavButton active={page === "dashboard"} icon={<LayoutDashboard size={18}/>} label="Dashboard" onClick={() => navigate("dashboard")}/>
        {isOwner ? <>
          <button className="nav-item" onClick={() => scrollToSection("owner-organizations")}><Building2 size={18}/>Organizations<span className="nav-count">24</span></button>
          <button className="nav-item" onClick={() => scrollToSection("owner-users")}><UsersRound size={18}/>Platform users</button>
          <button className="nav-item" onClick={() => scrollToSection("owner-security")}><ShieldCheck size={18}/>Security & audit</button>
          <button className="nav-item" onClick={() => scrollToSection("owner-revenue")}><CircleDollarSign size={18}/>Subscriptions</button>
        </> : <>
          <NavButton active={page === "leads"} icon={<UsersRound size={18}/>} label={isUser ? "My Leads" : "Leads"} count={isUser ? "3" : "28"} onClick={() => navigate("leads")}/>
          <NavButton active={page === "contacts"} icon={<UsersRound size={18}/>} label={isUser ? "My Contacts" : "Contacts"} onClick={() => navigate("contacts")}/>
          {hasBusinessAccounts && <NavButton active={page === "companies"} icon={<Building2 size={18}/>} label={isUser ? "My Companies" : "Companies"} onClick={() => navigate("companies")}/>}
          <NavButton active={page === "deals"} icon={<BriefcaseBusiness size={18}/>} label={isUser ? "My Deals" : "Deals"} count={isUser ? "3" : "14"} onClick={() => navigate("deals")}/>
          <NavButton active={page === "tasks"} icon={<CheckSquare2 size={18}/>} label={isUser ? "My Tasks" : "Tasks"} onClick={() => navigate("tasks")}/>
          {isCompanyAdmin && <>
            <span className="nav-section">Administration</span>
            <button className="nav-item" onClick={() => { setPage("dashboard"); window.setTimeout(() => document.getElementById("company-team-access")?.scrollIntoView({behavior:"smooth"}),40); }}><UserCog size={18}/>Team & access</button>
            <button className="nav-item" onClick={() => notify("Reports are represented in the admin dashboard for this frontend version.")}><BarChart3 size={18}/>Reports</button>
            <button className="nav-item" onClick={() => notify("Organization settings will connect to backend configuration in a later phase.")}><Settings size={18}/>Settings</button>
          </>}
        </>}
      </nav>

      <div className="sidebar-role-card"><span className={`role-scope-badge scope-${account.scope}`}>{account.shortLabel}</span><strong>{account.role}</strong><small>{isOwner ? "Platform scope" : account.workspace}</small>{!isOwner && <small className="business-model-mini">{modelMeta.label} · {modelMeta.short}</small>}</div>
      <div className="sidebar-profile"><div className="profile-avatar">{account.initials}</div><div className="profile-copy"><strong>{displayName}</strong><span>{account.role}</span></div><button className="icon-plain" onClick={onLogout}><LogOut size={18}/></button></div>
    </aside>

    {mobileNav && <button className="sidebar-overlay" onClick={() => setMobileNav(false)}/>} 

    <section className="dashboard-main">
      <header className="dashboard-topbar">
        <div className="dashboard-title-row"><button className="menu-button" onClick={() => setMobileNav(true)}><Menu size={20}/></button><div><p className="dashboard-kicker">{topKicker}</p><h1>{topTitle}</h1></div></div>
        <div className="dashboard-actions">
          <div className="dashboard-search"><Search size={17}/><input placeholder={isOwner ? "Search organizations, users..." : "Search CRM..."}/><kbd>⌘ K</kbd></div>
          <button className="icon-button" onClick={onToggleTheme}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</button>
          <div className="topbar-popover-wrap">
            <button className="icon-button notification-button" onClick={() => { setNotificationsOpen(v=>!v); setProfileOpen(false); }}><Bell size={18}/><span/></button>
            {notificationsOpen && <div className="topbar-popover notification-popover"><div className="popover-heading"><div><strong>Notifications</strong><span>{isOwner ? "Platform events" : "CRM updates"}</span></div></div>{isOwner ? <>
              <Notification title="New organization activated" detail="AsterWorks joined the Growth plan" time="12 min ago" icon={<Building2 size={15}/>}/>
              <Notification title="Security review" detail="2 privileged sessions require review" time="40 min ago" icon={<ShieldCheck size={15}/>}/>
              <Notification title="Backup completed" detail="Encrypted production backup verified" time="1 hr ago" icon={<CheckCircle2 size={15}/>}/>
            </> : <>
              <Notification title="New lead assigned" detail={isUser ? "Aarav Mehta assigned to you" : "Aarav Mehta assigned to Rahul"} time="8 min ago" icon={<UsersRound size={15}/>}/>
              <Notification title="Deal moved to Proposal" detail="BrightGrid Enterprise · ₹3.6L" time="35 min ago" icon={<BriefcaseBusiness size={15}/>}/>
              <Notification title="Task due soon" detail="Call Northstar Labs at 10:30 AM" time="1 hr ago" icon={<Clock3 size={15}/>}/>
            </>}</div>}
          </div>
          <div className="topbar-popover-wrap">
            <button className="topbar-profile-button" onClick={() => { setProfileOpen(v=>!v); setNotificationsOpen(false); }}><span>{account.initials}</span><div><strong>{displayName}</strong><small>{account.shortLabel}</small></div><ChevronDown size={15}/></button>
            {profileOpen && <div className="topbar-popover profile-popover"><div className="profile-popover-head"><span className="profile-avatar large">{account.initials}</span><div><strong>{displayName}</strong><span>{userEmail}</span><small>{isOwner ? "NexaCRM Platform" : account.workspace}</small></div></div><div className="profile-popover-row"><UserCog size={16}/><span>Role</span><strong>{account.role}</strong></div><div className="profile-popover-row"><ShieldCheck size={16}/><span>Auth</span><strong>Supabase session</strong></div><div className="profile-popover-row"><Laptop size={16}/><span>Device</span><strong>{trustedDevice ? "Trusted" : "Current session"}</strong></div><button className="profile-logout" onClick={onLogout}><LogOut size={16}/>Log out</button></div>}
          </div>
          {!isOwner && <button className="add-button" onClick={() => notify(isUser ? "Normal users can create records only where their granted permission allows it." : "Create form is frontend-only in this demo.")}><Plus size={18}/>{isUser ? "New activity" : "New lead"}</button>}
        </div>
      </header>

      <div className="dashboard-content">
        {page === "dashboard" && (isOwner ? <OwnerDashboard/> : isCompanyAdmin ? <CompanyAdminDashboard onNavigate={navigate} userEmail={userEmail} account={account} trustedDevice={trustedDevice} businessModel={businessModel} setBusinessModel={(model) => { setBusinessModel(model); notify(`Business model changed to ${BUSINESS_MODEL_META[model].label}. Workspace modules updated.`); }}/> : <NormalUserDashboard onNavigate={navigate} userEmail={userEmail} account={account} trustedDevice={trustedDevice} businessModel={businessModel}/>)}
        {!isOwner && page === "leads" && <LeadsPage scope={account.scope} businessModel={businessModel}/>} 
        {!isOwner && page === "contacts" && <ContactsPage scope={account.scope} businessModel={businessModel}/>} 
        {!isOwner && page === "companies" && hasBusinessAccounts && <CompaniesPage scope={account.scope}/>} 
        {!isOwner && page === "deals" && <DealsPage scope={account.scope} businessModel={businessModel}/>} 
        {!isOwner && page === "tasks" && <TasksPage scope={account.scope}/>} 
      </div>
    </section>
    {toast && <div className="demo-toast"><CheckCircle2 size={18}/>{toast}</div>}
  </main>;
}

function Notification({title, detail, time, icon}:{title:string;detail:string;time:string;icon:ReactNode}) { return <div className="notification-item unread"><span className="notification-icon">{icon}</span><div><strong>{title}</strong><p>{detail}</p><small>{time}</small></div></div>; }


function NavButton({ active, icon, label, count, onClick }: { active: boolean; icon: ReactNode; label: string; count?: string; onClick: () => void }) {
  return <button className={active ? "nav-item active" : "nav-item"} onClick={onClick}>{icon}{label}{count && <span className="nav-count">{count}</span>}</button>;
}

const pipeline = [
  { label: "New", value: "₹8.4L", count: 18, pct: 82 },
  { label: "Qualified", value: "₹6.2L", count: 12, pct: 66 },
  { label: "Proposal", value: "₹4.8L", count: 8, pct: 52 },
  { label: "Negotiation", value: "₹3.1L", count: 5, pct: 36 },
];

const leads = [
  { leadId: "L-1001", leadType: "Business" as const, name: "Aarav Mehta", company: "Northstar Labs", companyId: "C-201", email: "aarav@northstar.in", phone: "+91 98201 11001", source: "Website", owner: "Rahul", score: 84, value: "₹1.25L", status: "Qualified", last: "2 hours ago" },
  { leadId: "L-1002", leadType: "Business" as const, name: "Neha Kapoor", company: "AsterWorks", companyId: "C-202", email: "neha@asterworks.io", phone: "+91 98201 11002", source: "LinkedIn", owner: "Priya", score: 67, value: "₹92K", status: "New", last: "Today" },
  { leadId: "L-1003", leadType: "Business" as const, name: "Rohan Shah", company: "BrightGrid", companyId: "C-203", email: "rohan@brightgrid.co", phone: "+91 98201 11003", source: "Referral", owner: "Rahul", score: 91, value: "₹1.80L", status: "Proposal", last: "Yesterday" },
  { leadId: "L-1004", leadType: "Individual" as const, name: "Isha Nair", company: null, companyId: null, email: "isha.nair@gmail.com", phone: "+91 98201 11004", source: "Google Ads", owner: "Aman", score: 58, value: "₹74K", status: "Contacted", last: "Yesterday" },
  { leadId: "L-1005", leadType: "Business" as const, name: "Kabir Joshi", company: "OrbitStack", companyId: "C-205", email: "kabir@orbitstack.dev", phone: "+91 98201 11005", source: "Event", owner: "Priya", score: 73, value: "₹1.10L", status: "Qualified", last: "2 days ago" },
  { leadId: "L-1006", leadType: "Individual" as const, name: "Sara Khan", company: null, companyId: null, email: "sara.khan@gmail.com", phone: "+91 98201 11006", source: "Website", owner: "Rahul", score: 76, value: "₹63K", status: "New", last: "3 days ago" },
  { leadId: "L-1007", leadType: "Individual" as const, name: "Vikram Rao", company: null, companyId: null, email: "vikram.rao@gmail.com", phone: "+91 98201 11007", source: "Referral", owner: "Rahul", score: 82, value: "₹1.40L", status: "Qualified", last: "Today" },
];

const contacts = [
  { contactId: "P-301", contactType: "Business Contact" as const, name: "Aarav Mehta", email: "aarav@northstar.in", phone: "+91 98201 22001", company: "Northstar Labs", companyId: "C-201", owner: "Rahul", lifecycle: "Prospect" },
  { contactId: "P-302", contactType: "Business Contact" as const, name: "Rohan Shah", email: "rohan@brightgrid.co", phone: "+91 98201 22002", company: "BrightGrid", companyId: "C-203", owner: "Rahul", lifecycle: "Opportunity" },
  { contactId: "P-303", contactType: "Business Contact" as const, name: "Neha Kapoor", email: "neha@asterworks.io", phone: "+91 98201 22003", company: "AsterWorks", companyId: "C-202", owner: "Priya", lifecycle: "Prospect" },
  { contactId: "P-304", contactType: "Individual" as const, name: "Isha Nair", email: "isha.nair@gmail.com", phone: "+91 98201 22004", company: null, companyId: null, owner: "Aman", lifecycle: "Customer" },
  { contactId: "P-305", contactType: "Individual" as const, name: "Sara Khan", email: "sara.khan@gmail.com", phone: "+91 98201 22005", company: null, companyId: null, owner: "Rahul", lifecycle: "Prospect" },
  { contactId: "P-306", contactType: "Individual" as const, name: "Vikram Rao", email: "vikram.rao@gmail.com", phone: "+91 98201 22006", company: null, companyId: null, owner: "Rahul", lifecycle: "Opportunity" },
  { contactId: "P-307", contactType: "Business Contact" as const, name: "Kabir Joshi", email: "kabir@orbitstack.dev", phone: "+91 98201 22007", company: "OrbitStack", companyId: "C-205", owner: "Priya", lifecycle: "Customer" },
];

const companies = [
  { companyId: "C-201", name: "Northstar Labs", industry: "SaaS", location: "Bengaluru", contacts: 4, deals: 2, value: "₹3.4L", owner: "Rahul", health: "Active" },
  { companyId: "C-202", name: "AsterWorks", industry: "IT Services", location: "Pune", contacts: 3, deals: 1, value: "₹92K", owner: "Priya", health: "Active" },
  { companyId: "C-203", name: "BrightGrid", industry: "Energy", location: "Mumbai", contacts: 5, deals: 2, value: "₹4.1L", owner: "Rahul", health: "High Value" },
  { companyId: "C-204", name: "Nova Retail", industry: "Retail", location: "Delhi", contacts: 2, deals: 1, value: "₹74K", owner: "Aman", health: "Active" },
  { companyId: "C-205", name: "OrbitStack", industry: "Developer Tools", location: "Hyderabad", contacts: 6, deals: 3, value: "₹5.2L", owner: "Priya", health: "High Value" },
  { companyId: "C-206", name: "UrbanNest", industry: "Real Estate", location: "Navi Mumbai", contacts: 3, deals: 1, value: "₹63K", owner: "Aman", health: "At Risk" },
];

const dealColumns = [
  { stage: "Discovery", total: "₹4.1L", cards: [
    { dealId: "D-401", name: "OrbitStack Team Plan", contact: "Kabir Joshi", contactId: "P-307", company: "OrbitStack", companyId: "C-205", relation: "Person + Company" as const, value: "₹2.4L", close: "14 Oct", owner: "Priya" },
    { dealId: "D-402", name: "Sara Premium Plan", contact: "Sara Khan", contactId: "P-305", company: null, companyId: null, relation: "Person" as const, value: "₹1.7L", close: "18 Oct", owner: "Rahul" },
  ]},
  { stage: "Qualified", total: "₹5.6L", cards: [
    { dealId: "D-403", name: "Northstar Expansion", contact: "Aarav Mehta", contactId: "P-301", company: "Northstar Labs", companyId: "C-201", relation: "Person + Company" as const, value: "₹3.2L", close: "12 Oct", owner: "Rahul" },
    { dealId: "D-404", name: "Vikram Advisory Package", contact: "Vikram Rao", contactId: "P-306", company: null, companyId: null, relation: "Person" as const, value: "₹2.4L", close: "21 Oct", owner: "Rahul" },
  ]},
  { stage: "Proposal", total: "₹4.8L", cards: [
    { dealId: "D-405", name: "BrightGrid Enterprise", contact: "Rohan Shah", contactId: "P-302", company: "BrightGrid", companyId: "C-203", relation: "Person + Company" as const, value: "₹3.6L", close: "09 Oct", owner: "Rahul" },
    { dealId: "D-406", name: "Isha Annual Service", contact: "Isha Nair", contactId: "P-304", company: null, companyId: null, relation: "Person" as const, value: "₹1.2L", close: "16 Oct", owner: "Aman" },
  ]},
  { stage: "Negotiation", total: "₹3.1L", cards: [
    { dealId: "D-407", name: "Northstar Annual", contact: "Aarav Mehta", contactId: "P-301", company: "Northstar Labs", companyId: "C-201", relation: "Person + Company" as const, value: "₹3.1L", close: "08 Oct", owner: "Rahul" },
  ]},
];

function leadMatchesModel(lead: (typeof leads)[number], model: BusinessModel) {
  if (model === "b2b") return lead.leadType === "Business";
  if (model === "b2c") return lead.leadType === "Individual";
  return true;
}

function contactMatchesModel(contact: (typeof contacts)[number], model: BusinessModel) {
  if (model === "b2b") return Boolean(contact.companyId);
  if (model === "b2c") return !contact.companyId;
  return true;
}

function dealMatchesModel(deal: (typeof dealColumns)[number]["cards"][number], model: BusinessModel) {
  if (model === "b2b") return Boolean(deal.companyId);
  if (model === "b2c") return !deal.companyId;
  return true;
}

const funnelStages = [
  { label: "Visitors", value: "12,840", pct: 100 },
  { label: "Leads", value: "1,284", pct: 72 },
  { label: "MQL", value: "612", pct: 52 },
  { label: "SQL", value: "284", pct: 38 },
  { label: "Opportunities", value: "96", pct: 24 },
  { label: "Customers", value: "46", pct: 14 },
];

const activityFeed = [
  { icon: <UserPlus size={15}/>, title: "Lead created", detail: "Neha Kapoor · AsterWorks", time: "12 min ago" },
  { icon: <BriefcaseBusiness size={15}/>, title: "Deal stage changed", detail: "BrightGrid Enterprise → Proposal", time: "35 min ago" },
  { icon: <CheckSquare2 size={15}/>, title: "Task completed", detail: "Qualification call · Northstar Labs", time: "58 min ago" },
  { icon: <FileText size={15}/>, title: "Proposal uploaded", detail: "OrbitStack Team Plan", time: "1 hr ago" },
  { icon: <Activity size={15}/>, title: "Contact activity", detail: "Email opened · Nova Retail", time: "2 hrs ago" },
];

const sourcePerformance = [
  { source: "Website", leads: 428, conversion: "18.7%", revenue: "₹8.4L" },
  { source: "LinkedIn", leads: 262, conversion: "16.4%", revenue: "₹5.6L" },
  { source: "Referral", leads: 184, conversion: "24.5%", revenue: "₹6.2L" },
  { source: "Google Ads", leads: 156, conversion: "12.8%", revenue: "₹3.8L" },
];

function OwnerDashboard() {
  const organizations = [
    { name: "Northstar Labs", model: "B2B + B2C", plan: "Growth", users: 28, leads: "1,284", mrr: "₹48K", status: "Active", security: "Healthy" },
    { name: "AsterWorks", model: "B2B", plan: "Starter", users: 12, leads: "486", mrr: "₹19K", status: "Active", security: "Healthy" },
    { name: "BrightCare", model: "B2C", plan: "Enterprise", users: 64, leads: "2,102", mrr: "₹92K", status: "Active", security: "Review" },
    { name: "OrbitStack", model: "B2B", plan: "Growth", users: 31, leads: "972", mrr: "₹48K", status: "Trial", security: "Healthy" }
  ];
  return <>
    <section className="role-hero-card owner-hero">
      <div><span className="eyebrow"><Shield size={15}/>Platform owner dashboard</span><h2>NexaCRM SaaS control plane</h2><p>This account operates above customer organizations. Each tenant can configure NexaCRM as B2B, B2C or B2B + B2C without changing the platform owner’s isolation boundary.</p></div>
      <div className="role-boundary-card"><strong>Access boundary</strong><span>All organizations</span><small>Platform administration — tenant CRM data remains isolated</small></div>
    </section>
    <section className="metric-grid metric-grid-extended">
      <Metric icon={<Building2 size={20}/>} label="Customer organizations" value="24" note="3 added this month"/>
      <Metric icon={<BriefcaseBusiness size={20}/>} label="B2B tenants" value="11" note="Business Accounts enabled"/>
      <Metric icon={<UsersRound size={20}/>} label="B2C tenants" value="7" note="People-first workspace"/>
      <Metric icon={<Activity size={20}/>} label="Hybrid tenants" value="6" note="B2B + B2C enabled"/>
      <Metric icon={<CircleDollarSign size={20}/>} label="Monthly recurring revenue" value="₹8.6L" note="11.8% month over month"/>
      <Metric icon={<ShieldCheck size={20}/>} label="MFA coverage" value="91%" note="100% privileged roles"/>
      <Metric icon={<CheckCircle2 size={20}/>} label="Platform availability" value="99.98%" note="Last 30 days"/>
      <Metric icon={<RefreshCw size={20}/>} label="Backup status" value="Healthy" note="Restore test passed"/>
    </section>

    <section id="owner-organizations" className="panel-card role-section-anchor">
      <div className="panel-heading"><div><span className="panel-label">Tenant management</span><h2>Customer organizations & CRM model</h2></div><button className="filter-button"><Plus size={15}/>Add organization</button></div>
      <div className="table-wrap wide-table"><table className="leads-table workspace-table"><thead><tr><th>Organization</th><th>CRM model</th><th>Plan</th><th>Users</th><th>CRM leads</th><th>MRR</th><th>Status</th><th>Security</th><th></th></tr></thead><tbody>{organizations.map((org,i)=><tr key={org.name}><td><div className="lead-name-cell"><span className={`company-avatar avatar-${(i%4)+1}`}><Building2 size={16}/></span><div><strong>{org.name}</strong><span>Tenant #{String(i+101).padStart(4,'0')}</span></div></div></td><td><span className="model-chip">{org.model}</span></td><td>{org.plan}</td><td>{org.users}</td><td>{org.leads}</td><td><strong>{org.mrr}</strong></td><td><span className="status-chip status-qualified">{org.status}</span></td><td><span className={org.security === "Healthy" ? "positive-text" : "danger-text"}>{org.security}</span></td><td><button className="icon-plain"><MoreHorizontal size={18}/></button></td></tr>)}</tbody></table></div>
    </section>

    <section className="dashboard-grid-primary">
      <article id="owner-revenue" className="panel-card role-section-anchor"><div className="panel-heading"><div><span className="panel-label">Subscriptions</span><h2>Recurring revenue mix</h2></div><CircleDollarSign size={19}/></div><div className="owner-plan-grid"><PlanStat plan="Starter" orgs="9" mrr="₹1.7L" pct={22}/><PlanStat plan="Growth" orgs="11" mrr="₹4.8L" pct={56}/><PlanStat plan="Enterprise" orgs="4" mrr="₹2.1L" pct={22}/></div></article>
      <article id="owner-users" className="panel-card role-section-anchor"><div className="panel-heading"><div><span className="panel-label">Identity</span><h2>Platform access</h2></div><UserCog size={19}/></div><div className="security-status-grid"><SecurityStatus icon={<ShieldCheck size={17}/>} label="Owner admins" value="2 accounts" status="good"/><SecurityStatus icon={<UserCog size={17}/>} label="Company admins" value="31 accounts" status="good"/><SecurityStatus icon={<UsersRound size={17}/>} label="Normal users" value="385 accounts" status="neutral"/><SecurityStatus icon={<Laptop size={17}/>} label="Active sessions" value="176 sessions" status="neutral"/></div></article>
    </section>

    <section id="owner-security" className="dashboard-grid-primary role-section-anchor">
      <article className="panel-card"><div className="panel-heading"><div><span className="panel-label">Security envelope</span><h2>Platform controls</h2></div><ShieldCheck size={19}/></div><div className="security-status-grid"><SecurityStatus icon={<Building2 size={17}/>} label="Tenant isolation" value="Server-side enforced" status="good"/><SecurityStatus icon={<UserCog size={17}/>} label="RBAC" value="Role + record scope" status="good"/><SecurityStatus icon={<FileText size={17}/>} label="Audit trail" value="Append-oriented" status="good"/><SecurityStatus icon={<RefreshCw size={17}/>} label="Backups" value="Encrypted + tested" status="good"/><SecurityStatus icon={<KeyRound size={17}/>} label="Secrets" value="Managed outside frontend" status="good"/><SecurityStatus icon={<Activity size={17}/>} label="Alerts" value="2 reviews open" status="neutral"/></div></article>
      <article className="panel-card"><div className="panel-heading"><div><span className="panel-label">Privileged events</span><h2>Recent platform audit</h2></div><Activity size={19}/></div><div className="activity-feed"><AuditLine title="ORGANIZATION_CREATED" detail="BrightCare · B2C model" time="09:18"/><AuditLine title="BUSINESS_MODEL_CHANGED" detail="Northstar Labs · B2B → B2B + B2C" time="09:44"/><AuditLine title="ROLE_CHANGED" detail="Northstar Labs · Company Admin" time="10:02"/><AuditLine title="BACKUP_RESTORE_TEST" detail="Production database · passed" time="10:25"/></div></article>
    </section>
  </>;
}

function CompanyAdminDashboard({ onNavigate, userEmail, account, trustedDevice, businessModel, setBusinessModel }: { onNavigate:(page:PageKey)=>void; userEmail:string; account:AccountConfig; trustedDevice:boolean; businessModel:BusinessModel; setBusinessModel:(model:BusinessModel)=>void }) {
  const modelMeta = BUSINESS_MODEL_META[businessModel];
  const modelLeads = leads.filter(lead => leadMatchesModel(lead, businessModel));
  const individualCount = contacts.filter(contact => !contact.companyId).length;
  const businessContactCount = contacts.filter(contact => Boolean(contact.companyId)).length;
  return <>
    <section className="role-hero-card company-admin-hero"><div><span className="eyebrow"><Building2 size={15}/>Organization admin dashboard</span><h2>{account.workspace} CRM overview</h2><p>You manage this organization’s users, roles, CRM records and workflows. The workspace is currently configured for <strong>{modelMeta.label}</strong>: {modelMeta.description}</p><div className="welcome-actions"><button className="add-button" onClick={()=>onNavigate("leads")}><UserPlus size={16}/>Review leads</button><button className="filter-button" onClick={()=>onNavigate("contacts")}><UsersRound size={16}/>Open contacts</button><button className="filter-button" onClick={()=>onNavigate("deals")}><BriefcaseBusiness size={16}/>Open pipeline</button></div></div><div className="account-session-card"><div className="account-session-head"><span className="profile-avatar large">NA</span><div><strong>Northstar Admin</strong><span>{userEmail}</span></div></div><div className="session-line"><UserCog size={15}/><span>Role</span><strong>{account.role}</strong></div><div className="session-line"><Building2 size={15}/><span>Tenant</span><strong>{account.workspace}</strong></div><div className="session-line"><BriefcaseBusiness size={15}/><span>CRM model</span><strong>{modelMeta.label}</strong></div><div className="session-line"><ShieldCheck size={15}/><span>MFA</span><strong className="positive-text">Verified</strong></div><div className="session-line"><Laptop size={15}/><span>Device</span><strong>{trustedDevice ? "Trusted" : "Current session"}</strong></div></div></section>

    <section className="panel-card business-model-panel">
      <div className="panel-heading"><div><span className="panel-label">Organization configuration</span><h2>Business model & workspace modules</h2></div><span className="model-chip">{modelMeta.label}</span></div>
      <p className="panel-description">Choose how this company sells. Contacts/People remain fundamental in every model. Companies are an optional Business Accounts module.</p>
      <div className="business-model-selector">
        {(Object.keys(BUSINESS_MODEL_META) as BusinessModel[]).map(model => <button key={model} className={businessModel === model ? "business-model-option active" : "business-model-option"} onClick={()=>setBusinessModel(model)}><div><strong>{BUSINESS_MODEL_META[model].label}</strong><span>{BUSINESS_MODEL_META[model].short}</span></div><p>{BUSINESS_MODEL_META[model].description}</p><small>{model === "b2c" ? "Workspace: Dashboard · Leads · Contacts · Deals · Tasks" : "Workspace: Dashboard · Leads · Contacts · Companies · Deals · Tasks"}</small></button>)}
      </div>
      <div className="architecture-strip">
        <ArchitectureNode title="Lead" text="Individual or business enquiry" required/>
        <ArrowRight size={17}/>
        <ArchitectureNode title="Person / Contact" text="Fundamental customer person" required/>
        <ArrowRight size={17}/>
        <ArchitectureNode title="Company" text="Optional Business Account" required={businessModel !== "b2c"}/>
        <ArrowRight size={17}/>
        <ArchitectureNode title="Deal" text="Person, company or both" required/>
      </div>
    </section>

    <section className="metric-grid metric-grid-extended"><Metric icon={<UsersRound size={20}/>} label="Model leads" value={String(modelLeads.length)} note={`${modelMeta.label} demo records`}/><Metric icon={<UsersRound size={20}/>} label="People / contacts" value={String(contacts.filter(c=>contactMatchesModel(c,businessModel)).length)} note={businessModel === "hybrid" ? `${individualCount} individual · ${businessContactCount} business` : "Visible in current model"}/><Metric icon={<Building2 size={20}/>} label="Business accounts" value={businessModel === "b2c" ? "Disabled" : "342"} note={businessModel === "b2c" ? "Optional module hidden" : "Companies enabled"}/><Metric icon={<BriefcaseBusiness size={20}/>} label="Pipeline value" value="₹23.6L" note="Open opportunities"/><Metric icon={<UsersRound size={20}/>} label="Team users" value="28" note="24 active today"/><Metric icon={<CheckSquare2 size={20}/>} label="Tasks due" value="18" note="6 overdue"/><Metric icon={<HeartPulse size={20}/>} label="At-risk customers" value="7" note="Needs intervention"/><Metric icon={<Target size={20}/>} label="Win rate" value="34.8%" note="+2.6 pts"/></section>

    <section className="dashboard-grid-primary"><article className="panel-card funnel-card"><div className="panel-heading"><div><span className="panel-label">Lead lifecycle</span><h2>Acquisition & qualification funnel</h2></div></div><div className="funnel-list">{funnelStages.map((stage,index)=><div className="funnel-row" key={stage.label}><div className="funnel-row-head"><span>{stage.label}</span><strong>{stage.value}</strong></div><div className="funnel-track"><span style={{width:`${stage.pct}%`}}/></div>{index<funnelStages.length-1&&<small>{Math.round((funnelStages[index+1].pct/stage.pct)*100)}% progression</small>}</div>)}</div></article><article className="panel-card"><div className="panel-heading"><div><span className="panel-label">Sales pipeline</span><h2>Deal stages</h2></div><button className="icon-plain" onClick={()=>onNavigate("deals")}><ArrowRight size={18}/></button></div><div className="pipeline-list">{pipeline.map(stage=><div className="pipeline-row" key={stage.label}><div className="pipeline-meta"><strong>{stage.label}</strong><span>{stage.count} deals · {stage.value}</span></div><div className="pipeline-track"><span style={{width:`${stage.pct}%`}}/></div></div>)}</div></article></section>

    <section id="company-team-access" className="dashboard-grid-primary role-section-anchor"><article className="panel-card"><div className="panel-heading"><div><span className="panel-label">RBAC administration</span><h2>Team & access</h2></div><button className="filter-button"><UserPlus size={15}/>Invite user</button></div><div className="role-distribution"><RoleLine role="Company Admin" count="2" scope="Organization administration"/><RoleLine role="Marketing" count="2" scope="Campaigns / approved marketing data"/><RoleLine role="Sales Manager" count="3" scope="Team pipeline + reports"/><RoleLine role="Sales Executive" count="8" scope="Assigned leads / contacts / deals"/><RoleLine role="Support Manager" count="2" scope="Ticket queues / SLA oversight"/><RoleLine role="Support Agent" count="5" scope="Assigned tickets / customers"/><RoleLine role="Customer Success" count="3" scope="Onboarding / renewals"/><RoleLine role="Finance" count="1" scope="Billing / subscription data"/><RoleLine role="Viewer / Auditor" count="2" scope="Read-only approved data"/></div></article><article className="panel-card"><div className="panel-heading"><div><span className="panel-label">Organization security</span><h2>Access posture</h2></div><ShieldCheck size={19}/></div><div className="security-status-grid"><SecurityStatus icon={<BadgeCheck size={17}/>} label="MFA coverage" value="93% users" status="good"/><SecurityStatus icon={<UserCog size={17}/>} label="RBAC" value="Role + record scope" status="good"/><SecurityStatus icon={<Building2 size={17}/>} label="Tenant isolation" value="Northstar Labs only" status="good"/><SecurityStatus icon={<FileText size={17}/>} label="Audit events today" value="184 recorded" status="neutral"/><SecurityStatus icon={<Download size={17}/>} label="Exports" value="Approval required" status="neutral"/><SecurityStatus icon={<Shield size={17}/>} label="Security alerts" value="No critical alerts" status="good"/></div></article></section>

    <section className="dashboard-grid-secondary"><article className="panel-card"><div className="panel-heading"><div><span className="panel-label">Lead management</span><h2>Recent {modelMeta.label} leads</h2></div><button className="text-link" onClick={()=>onNavigate("leads")}>View all</button></div><div className="table-wrap"><table className="leads-table"><thead><tr><th>Lead</th><th>Type</th><th>Owner</th><th>Status</th></tr></thead><tbody>{modelLeads.slice(0,4).map((lead,index)=><tr key={lead.name}><td><LeadCell lead={lead} index={index}/></td><td><span className="model-chip subtle">{lead.leadType}</span></td><td>{lead.owner}</td><td><StatusChip status={lead.status}/></td></tr>)}</tbody></table></div></article><article className="panel-card"><div className="panel-heading"><div><span className="panel-label">Record architecture</span><h2>Underlying relationship rules</h2></div><ShieldCheck size={19}/></div><div className="record-rule-list"><Permission ok text="A person/contact can exist without a company"/><Permission ok text="company_id is optional on person/contact records"/><Permission ok text="A deal may link to a person, a company, or both"/><Permission ok text="Companies are enabled only when the organization needs Business Accounts"/><Permission ok text="Tenant and role permissions still apply to every record"/></div></article></section>
  </>;
}

function ArchitectureNode({title,text,required}:{title:string;text:string;required:boolean}) {
  return <div className={required ? "architecture-node active" : "architecture-node optional"}><strong>{title}</strong><span>{text}</span><small>{required ? "Enabled" : "Optional / hidden"}</small></div>;
}

function NormalUserDashboard({ onNavigate, userEmail, account, trustedDevice, businessModel }: { onNavigate:(page:PageKey)=>void; userEmail:string; account:AccountConfig; trustedDevice:boolean; businessModel:BusinessModel }) {
  const modelMeta = BUSINESS_MODEL_META[businessModel];
  const mine = leads.filter(l=>l.owner === "Rahul" && leadMatchesModel(l,businessModel));
  const myContacts = contacts.filter(c=>c.owner === "Rahul" && contactMatchesModel(c,businessModel));
  const myDeals = dealColumns.flatMap(c=>c.cards.map(card=>({...card,stage:c.stage}))).filter(d=>d.owner === "Rahul" && dealMatchesModel(d,businessModel));
  return <>
    <section className="role-hero-card user-hero"><div><span className="eyebrow"><UsersRound size={15}/>Normal user dashboard</span><h2>Good morning, Rahul</h2><p>You are signed in as <strong>{account.role}</strong> inside a <strong>{modelMeta.label}</strong> organization. Your workspace shows only assigned/permitted people, business accounts when enabled, deals and activities.</p><div className="welcome-actions"><button className="add-button" onClick={()=>onNavigate("leads")}><UsersRound size={16}/>My leads</button><button className="filter-button" onClick={()=>onNavigate("contacts")}><UsersRound size={16}/>My contacts</button><button className="filter-button" onClick={()=>onNavigate("tasks")}><CheckSquare2 size={16}/>My tasks</button></div></div><div className="account-session-card"><div className="account-session-head"><span className="profile-avatar large">RS</span><div><strong>Rahul Sharma</strong><span>{userEmail}</span></div></div><div className="session-line"><UserCog size={15}/><span>Role</span><strong>{account.role}</strong></div><div className="session-line"><Building2 size={15}/><span>Organization</span><strong>{account.workspace}</strong></div><div className="session-line"><BriefcaseBusiness size={15}/><span>CRM model</span><strong>{modelMeta.label}</strong></div><div className="session-line"><ShieldCheck size={15}/><span>Record scope</span><strong className="positive-text">Assigned / permitted</strong></div><div className="session-line"><Laptop size={15}/><span>Device</span><strong>{trustedDevice ? "Trusted" : "Current session"}</strong></div></div></section>

    <section className="workspace-model-banner"><div><strong>{modelMeta.label} workspace</strong><span>{businessModel === "b2c" ? "Companies are hidden. Individual people are handled through Contacts." : businessModel === "b2b" ? "Companies are active Business Accounts. Contacts can be linked to them." : "Both individual people and business-account relationships are available."}</span></div><div className="workspace-module-pills"><span>Leads</span><span>Contacts</span>{businessModel !== "b2c" && <span>Companies</span>}<span>Deals</span><span>Tasks</span></div></section>

    <section className="metric-grid metric-grid-extended"><Metric icon={<UsersRound size={20}/>} label="My leads" value={String(mine.length)} note={`${modelMeta.label} assigned`}/><Metric icon={<UsersRound size={20}/>} label="My contacts" value={String(myContacts.length)} note="People I can work with"/><Metric icon={<BriefcaseBusiness size={20}/>} label="My opportunities" value={String(myDeals.length)} note="Assigned opportunities"/><Metric icon={<CircleDollarSign size={20}/>} label="My pipeline value" value="₹9.9L" note="Current active deals"/><Metric icon={<Clock3 size={20}/>} label="Today's calls" value="4" note="Next at 10:30 AM"/><Metric icon={<CheckSquare2 size={20}/>} label="Follow-ups" value="7" note="2 overdue"/><Metric icon={<CalendarDays size={20}/>} label="Demos" value="2" note="This week"/><Metric icon={<Target size={20}/>} label="My win rate" value="38.5%" note="Last 90 days"/></section>

    <section className="dashboard-grid-primary"><article className="panel-card"><div className="panel-heading"><div><span className="panel-label">My pipeline</span><h2>Assigned opportunities</h2></div><button className="text-link" onClick={()=>onNavigate("deals")}>View all</button></div><div className="my-deal-list">{myDeals.map(deal=><div className="my-deal-row" key={deal.dealId}><span className="deal-dot dot-2"/><div><strong>{deal.name}</strong><small>{deal.company ? `${deal.contact} · ${deal.company}` : `${deal.contact} · Individual`} · {deal.stage}</small></div><span>{deal.close}</span><b>{deal.value}</b></div>)}</div></article><article className="panel-card"><div className="panel-heading"><div><span className="panel-label">Today</span><h2>My tasks & follow-ups</h2></div><button className="icon-plain" onClick={()=>onNavigate("tasks")}><ArrowRight size={18}/></button></div><div className="task-list"><TaskMini title="Call Northstar Labs" meta="10:30 AM · Business account"/><TaskMini title="Follow up with Sara Khan" meta="12:00 PM · Individual lead"/><TaskMini title="Send BrightGrid proposal" meta="2:00 PM · Deal follow-up"/><TaskMini title="Update opportunity notes" meta="4:30 PM · CRM hygiene"/></div></article></section>

    <section className="dashboard-grid-secondary"><article className="panel-card"><div className="panel-heading"><div><span className="panel-label">Assigned work</span><h2>My leads</h2></div><button className="text-link" onClick={()=>onNavigate("leads")}>Open workspace</button></div><div className="table-wrap"><table className="leads-table"><thead><tr><th>Lead</th><th>Type</th><th>Score</th><th>Status</th></tr></thead><tbody>{mine.map((lead,index)=><tr key={lead.email}><td><LeadCell lead={lead} index={index}/></td><td><span className="model-chip subtle">{lead.leadType}</span></td><td><Score value={lead.score}/></td><td><StatusChip status={lead.status}/></td></tr>)}</tbody></table></div></article><article className="panel-card"><div className="panel-heading"><div><span className="panel-label">Access boundary</span><h2>What this user can access</h2></div><ShieldCheck size={19}/></div><div className="permission-list"><Permission ok text="View/update assigned leads, contacts and opportunities"/><Permission ok text="Create activities, notes, tasks and follow-ups"/>{businessModel !== "b2c" && <Permission ok text="View companies linked to assigned work"/>}<Permission ok text="Work with individual people without a company"/><Permission ok text="See own pipeline and sales performance"/><Permission text="Manage users, roles or organization settings"/><Permission text="View unrelated team records unless granted"/><Permission text="Access other customer organizations"/></div></article></section>
  </>;
}

function PlanStat({plan,orgs,mrr,pct}:{plan:string;orgs:string;mrr:string;pct:number}) { return <div className="plan-stat"><div><strong>{plan}</strong><span>{orgs} organizations</span></div><b>{mrr}</b><div className="funnel-track"><span style={{width:`${pct}%`}}/></div></div>; }
function AuditLine({title,detail,time}:{title:string;detail:string;time:string}) { return <div className="activity-feed-item"><span className="activity-feed-icon"><Activity size={15}/></span><div><strong>{title}</strong><p>{detail}</p></div><time>{time}</time></div>; }
function RoleLine({role,count,scope}:{role:string;count:string;scope:string}) { return <div className="role-line"><span className="profile-avatar mini">{role.split(' ').map(x=>x[0]).join('').slice(0,2)}</span><div><strong>{role}</strong><small>{scope}</small></div><b>{count}</b></div>; }
function Permission({ok=false,text}:{ok?:boolean;text:string}) { return <div className={ok ? "permission-item allowed" : "permission-item denied"}>{ok ? <CheckCircle2 size={16}/> : <X size={16}/>}<span>{text}</span></div>; }


function SecurityStatus({ icon, label, value, status }: { icon: ReactNode; label: string; value: string; status: "good" | "neutral" }) {
  return <div className="security-status-item"><span className={`security-status-icon ${status}`}>{icon}</span><div><span>{label}</span><strong>{value}</strong></div></div>;
}

function LeadsPage({ scope, businessModel }: { scope: AccessScope; businessModel: BusinessModel }) {
  const [query, setQuery] = useState("");
  const modelMeta = BUSINESS_MODEL_META[businessModel];
  const modelVisible = leads.filter(l => leadMatchesModel(l, businessModel));
  const visible = scope === "assigned" ? modelVisible.filter(l => l.owner === "Rahul") : modelVisible;
  const filtered = visible.filter(l => `${l.name} ${l.company ?? "individual"} ${l.email} ${l.source} ${l.status} ${l.leadType}`.toLowerCase().includes(query.toLowerCase()));
  const businessCount = visible.filter(l => l.leadType === "Business").length;
  const individualCount = visible.filter(l => l.leadType === "Individual").length;
  return <PageFrame title={scope === "assigned" ? "My Leads" : "Lead workspace"} description={`Capture and qualify ${modelMeta.label} prospects. A lead may be an individual person or a person associated with a business.`} icon={<UsersRound size={20} />}>
    <section className="workspace-model-banner compact"><div><strong>{modelMeta.label} lead model</strong><span>{businessModel === "b2c" ? "Every visible lead is an individual; no company record is required." : businessModel === "b2b" ? "Visible leads are business-oriented and can be associated with a Business Account." : "Both individual and business leads can coexist."}</span></div></section>
    <section className="page-stat-grid">
      <MiniStat label={scope === "assigned" ? "My visible leads" : "Visible leads"} value={String(visible.length)} note={`${modelMeta.label} demo records`} />
      <MiniStat label="Individual leads" value={String(individualCount)} note="company_id may be NULL" />
      <MiniStat label="Business leads" value={String(businessCount)} note={businessModel === "b2c" ? "Hidden in B2C" : "Business Account eligible"} />
      <MiniStat label="Avg. lead score" value="68" note="Configurable scoring" />
    </section>
    <DataToolbar query={query} setQuery={setQuery} placeholder="Search leads, person, company or email..." />
    <article className="panel-card page-table-card">
      <div className="table-wrap wide-table"><table className="leads-table workspace-table"><thead><tr><th><input type="checkbox" /></th><th>Lead / person</th><th>Type</th><th>Company</th><th>Source</th><th>Owner</th><th>Score</th><th>Potential</th><th>Status</th><th></th></tr></thead><tbody>
        {filtered.map((lead, index) => <tr key={lead.leadId}><td><input type="checkbox" /></td><td><LeadCell lead={lead} index={index}/></td><td><span className="model-chip subtle">{lead.leadType}</span></td><td>{lead.company ?? <span className="muted-cell">No company</span>}</td><td>{lead.source}</td><td>{lead.owner}</td><td><Score value={lead.score}/></td><td><strong>{lead.value}</strong></td><td><StatusChip status={lead.status}/></td><td><button className="icon-plain"><MoreHorizontal size={18}/></button></td></tr>)}
      </tbody></table></div>
      <TableFooter count={filtered.length} total={visible.length}/>
    </article>
  </PageFrame>;
}

function ContactsPage({ scope, businessModel }: { scope: AccessScope; businessModel: BusinessModel }) {
  const [query, setQuery] = useState("");
  const modelMeta = BUSINESS_MODEL_META[businessModel];
  const modelVisible = contacts.filter(c => contactMatchesModel(c, businessModel));
  const visible = scope === "assigned" ? modelVisible.filter(c => c.owner === "Rahul") : modelVisible;
  const filtered = visible.filter(c => `${c.name} ${c.email} ${c.phone} ${c.company ?? "individual"} ${c.contactType} ${c.lifecycle}`.toLowerCase().includes(query.toLowerCase()));
  return <PageFrame title={scope === "assigned" ? "My Contacts" : "Contacts / People"} description="People are fundamental CRM records. A person can exist independently or optionally belong to a business account." icon={<UsersRound size={20} />}>
    <section className="workspace-model-banner compact"><div><strong>People-first record model</strong><span>{businessModel === "b2b" ? "Contacts are people associated with business accounts." : businessModel === "b2c" ? "Contacts are individual customers/prospects; company_id is not required." : "Contacts may be individual customers or people linked to companies."}</span></div><span className="model-chip">{modelMeta.label}</span></section>
    <section className="page-stat-grid">
      <MiniStat label={scope === "assigned" ? "My contacts" : "Visible contacts"} value={String(visible.length)} note="People in current model" />
      <MiniStat label="Individual people" value={String(visible.filter(c=>!c.companyId).length)} note="No company required" />
      <MiniStat label="Business contacts" value={String(visible.filter(c=>Boolean(c.companyId)).length)} note={businessModel === "b2c" ? "Hidden in B2C" : "Linked to companies"} />
      <MiniStat label="Lifecycle" value="Prospect → Customer" note="Independent of company" />
    </section>
    <DataToolbar query={query} setQuery={setQuery} placeholder="Search people, email, phone or company..." />
    <article className="panel-card page-table-card">
      <div className="table-wrap wide-table"><table className="leads-table workspace-table"><thead><tr><th>Person</th><th>Contact type</th><th>Phone</th><th>Company</th><th>Owner</th><th>Lifecycle</th><th>Record ID</th><th></th></tr></thead><tbody>
        {filtered.map((contact,index)=><tr key={contact.contactId}><td><div className="lead-name-cell"><span className={`lead-avatar avatar-${(index%4)+1}`}>{contact.name.split(" ").map(x=>x[0]).join("")}</span><div><strong>{contact.name}</strong><span>{contact.email}</span></div></div></td><td><span className="model-chip subtle">{contact.contactType}</span></td><td>{contact.phone}</td><td>{contact.company ?? <span className="muted-cell">Individual / no company</span>}</td><td>{contact.owner}</td><td><span className="status-chip status-qualified">{contact.lifecycle}</span></td><td><code className="record-id">{contact.contactId}</code></td><td><button className="icon-plain"><MoreHorizontal size={18}/></button></td></tr>)}
      </tbody></table></div>
      <TableFooter count={filtered.length} total={visible.length}/>
    </article>
  </PageFrame>;
}

function CompaniesPage({ scope }: { scope: AccessScope }) {
  const [query, setQuery] = useState("");
  const visible = scope === "assigned" ? companies.filter(c => c.owner === "Rahul") : companies;
  const filtered = visible.filter(c => `${c.name} ${c.industry} ${c.location} ${c.owner}`.toLowerCase().includes(query.toLowerCase()));
  return <PageFrame title={scope === "assigned" ? "My Companies" : "Companies / Business Accounts"} description="Optional Business Accounts module for B2B relationships. A company groups people, deals and activities without being mandatory for every customer." icon={<Building2 size={20} />}>
    <section className="page-stat-grid">
      <MiniStat label={scope === "assigned" ? "My linked companies" : "Business accounts"} value={scope === "assigned" ? String(visible.length) : "342"} note={scope === "assigned" ? "Linked to assigned CRM work" : "+18 this month"} />
      <MiniStat label="Active accounts" value="286" note="83.6% active" />
      <MiniStat label="Open deal value" value="₹23.6L" note="Across 42 accounts" />
      <MiniStat label="High-value accounts" value="38" note="₹2L+ potential" />
    </section>
    <DataToolbar query={query} setQuery={setQuery} placeholder="Search companies or industry..." />
    <article className="panel-card page-table-card">
      <div className="table-wrap wide-table"><table className="leads-table workspace-table"><thead><tr><th>Company</th><th>Industry</th><th>Location</th><th>Contacts</th><th>Open deals</th><th>Pipeline value</th><th>Owner</th><th>Account health</th><th></th></tr></thead><tbody>
        {filtered.map((company, index) => <tr key={company.name}><td><CompanyCell company={company} index={index}/></td><td>{company.industry}</td><td>{company.location}</td><td>{company.contacts}</td><td>{company.deals}</td><td><strong>{company.value}</strong></td><td>{company.owner}</td><td><span className={`account-chip account-${company.health.toLowerCase().replace(' ','-')}`}>{company.health}</span></td><td><button className="icon-plain"><MoreHorizontal size={18}/></button></td></tr>)}
      </tbody></table></div>
      <TableFooter count={filtered.length} total={scope === "assigned" ? visible.length : 342}/>
    </article>
  </PageFrame>;
}

function DealsPage({ scope, businessModel }: { scope: AccessScope; businessModel: BusinessModel }) {
  const modelMeta = BUSINESS_MODEL_META[businessModel];
  const visibleColumns = dealColumns.map(col => ({...col, cards: col.cards.filter(card => dealMatchesModel(card,businessModel) && (scope !== "assigned" || card.owner === "Rahul"))})).filter(col => col.cards.length);
  const visibleDeals = visibleColumns.flatMap(col => col.cards);
  return <PageFrame title={scope === "assigned" ? "My Deals" : "Sales pipeline"} description="Deals can belong to a person, a company, or both. Company linkage is optional and depends on the organization’s business model." icon={<BriefcaseBusiness size={20} />}>
    <section className="workspace-model-banner compact"><div><strong>{modelMeta.label} opportunity model</strong><span>{businessModel === "b2c" ? "Deals are linked directly to individual people." : businessModel === "b2b" ? "Deals typically link to a company and may also identify a primary contact." : "A deal may be person-only or person + company."}</span></div></section>
    <section className="page-stat-grid">
      <MiniStat label={scope === "assigned" ? "My visible deals" : "Visible deals"} value={String(visibleDeals.length)} note={`${modelMeta.label} pipeline`} />
      <MiniStat label="Person-only deals" value={String(visibleDeals.filter(d=>!d.companyId).length)} note="No company required" />
      <MiniStat label="Company-linked deals" value={String(visibleDeals.filter(d=>Boolean(d.companyId)).length)} note={businessModel === "b2c" ? "Hidden in B2C" : "Business account linkage"} />
      <MiniStat label="Win rate" value="34.8%" note="+2.6 pts" />
    </section>
    <div className="kanban-toolbar"><div className="segmented"><button className="active">Pipeline</button><button>List</button></div><div className="toolbar-right"><button className="filter-button"><Filter size={15}/>Owner: All</button><button className="filter-button"><CalendarDays size={15}/>This quarter</button></div></div>
    <section className="deal-board">
      {visibleColumns.map(col => <article className="deal-column" key={col.stage}>
        <header><div><span>{col.stage}</span><strong>{col.cards.length}</strong></div><b>{col.total}</b></header>
        <div className="deal-card-list">{col.cards.map((deal, i) => <div className="deal-card" key={deal.dealId}><div className="deal-card-top"><span className={`deal-dot dot-${(i % 4)+1}`}/><span className="model-chip subtle">{deal.relation}</span><button className="icon-plain"><MoreHorizontal size={17}/></button></div><h3>{deal.name}</h3><p>{deal.contact}{deal.company ? ` · ${deal.company}` : " · Individual"}</p><div className="deal-value"><CircleDollarSign size={15}/><strong>{deal.value}</strong></div><div className="deal-meta"><span><CalendarDays size={13}/>{deal.close}</span><span className="owner-pill">{deal.owner[0]}</span></div></div>)}</div>
        <button className="column-add"><Plus size={15}/>Add deal</button>
      </article>)}
    </section>
  </PageFrame>;
}

function TasksPage({ scope }: { scope: AccessScope }) {
  const [done, setDone] = useState<Record<string, boolean>>({});
  const taskGroups = [
    { title: "Overdue", tone: "danger", items: [
      ["Follow up with UrbanNest", "UrbanNest · Sales follow-up", "Yesterday, 4:00 PM", "High"],
    ]},
    { title: "Today", tone: "today", items: [
      ["Call Northstar Labs", "Northstar Labs · Discovery", "10:30 AM", "High"],
      ["Send proposal to BrightGrid", "BrightGrid · Proposal", "12:00 PM", "Medium"],
      ["Product demo with AsterWorks", "AsterWorks · Demo", "3:30 PM", "Medium"],
      ["Review weekly pipeline", "Internal · Sales team", "5:00 PM", "Low"],
    ]},
    { title: "Upcoming", tone: "upcoming", items: [
      ["Prepare OrbitStack quotation", "OrbitStack · Quote", "Tomorrow, 11:00 AM", "Medium"],
      ["Renewal call with CoreWave", "CoreWave · Renewal", "8 Oct, 2:00 PM", "High"],
      ["Update lead qualification rules", "CRM admin · Configuration", "9 Oct", "Low"],
    ]},
  ];
  return <PageFrame title="Tasks & follow-ups" description="Organize sales activities, reminders and next actions linked to CRM records." icon={<CheckSquare2 size={20} />}>
    <section className="page-stat-grid">
      <MiniStat label={scope === "assigned" ? "My due today" : "Due today"} value={scope === "assigned" ? "4" : "8"} note={scope === "assigned" ? "2 high priority" : "4 high priority"} />
      <MiniStat label="Overdue" value="3" note="Needs attention" />
      <MiniStat label="Completed this week" value="27" note="+18% vs last week" />
      <MiniStat label="Completion rate" value="86%" note="Last 30 days" />
    </section>
    <div className="task-page-toolbar"><div className="segmented"><button className="active">My tasks</button><button>Team</button><button>Completed</button></div><button className="filter-button"><ListFilter size={15}/>All activity types</button></div>
    <section className="task-groups">
      {taskGroups.map(group => <article className="panel-card task-group" key={group.title}>
        <div className="task-group-heading"><div><span className={`group-dot ${group.tone}`}/><h2>{group.title}</h2><span className="group-count">{group.items.length}</span></div><button className="icon-plain"><MoreHorizontal size={18}/></button></div>
        <div className="task-page-list">{group.items.map(item => {
          const id = `${group.title}-${item[0]}`;
          return <label className={done[id] ? "task-row completed" : "task-row"} key={id}>
            <input type="checkbox" checked={Boolean(done[id])} onChange={e => setDone(v => ({...v, [id]: e.target.checked}))}/>
            <div className="task-row-main"><strong>{item[0]}</strong><span>{item[1]}</span></div>
            <div className="task-time"><Clock3 size={14}/>{item[2]}</div>
            <span className={`priority-chip priority-${item[3].toLowerCase()}`}>{item[3]}</span>
            <button className="icon-plain" type="button"><MoreHorizontal size={18}/></button>
          </label>;
        })}</div>
      </article>)}
    </section>
  </PageFrame>;
}

function PageFrame({ title, description, icon, children }: { title: string; description: string; icon: ReactNode; children: ReactNode }) {
  return <><section className="workspace-hero"><div className="workspace-icon">{icon}</div><div><h2>{title}</h2><p>{description}</p></div></section>{children}</>;
}

function Metric({ icon, label, value, note }: { icon: ReactNode; label: string; value: string; note: string }) {
  return <article className="metric-card"><div className="metric-icon">{icon}</div><div className="metric-copy"><span>{label}</span><strong>{value}</strong><small className="positive"><TrendingUp size={13}/>{note}</small></div></article>;
}

function MiniStat({ label, value, note }: { label: string; value: string; note: string }) {
  return <article className="page-stat"><span>{label}</span><strong>{value}</strong><small>{note}</small></article>;
}

function DataToolbar({ query, setQuery, placeholder }: { query: string; setQuery: (v: string) => void; placeholder: string }) {
  return <div className="data-toolbar"><div className="page-search"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder={placeholder}/></div><div className="toolbar-right"><button className="filter-button"><Filter size={15}/>Filters</button><button className="filter-button"><ChevronDown size={15}/>All owners</button></div></div>;
}

function LeadCell({ lead, index }: { lead: (typeof leads)[number]; index: number }) {
  return <div className="lead-name-cell"><span className={`lead-avatar avatar-${(index%4)+1}`}>{lead.name.split(" ").map(x => x[0]).join("")}</span><div><strong>{lead.name}</strong><span>{lead.company ? `${lead.company} · ${lead.email}` : `Individual · ${lead.email}`}</span></div></div>;
}

function CompanyCell({ company, index }: { company: (typeof companies)[number]; index: number }) {
  return <div className="lead-name-cell"><span className={`company-avatar avatar-${(index%4)+1}`}><Building2 size={16}/></span><div><strong>{company.name}</strong><span>{company.industry}</span></div></div>;
}

function StatusChip({ status }: { status: string }) {
  return <span className={`status-chip status-${status.toLowerCase()}`}>{status}</span>;
}

function Score({ value }: { value: number }) {
  const cls = value >= 80 ? "score-high" : value >= 60 ? "score-medium" : "score-low";
  return <span className={`score-pill ${cls}`}>{value}</span>;
}

function TableFooter({ count, total }: { count: number; total: number }) {
  return <div className="table-footer"><span>Showing {count} demo records · {total.toLocaleString()} total</span><div><button disabled>Previous</button><button className="active">1</button><button>2</button><button>3</button><button>Next</button></div></div>;
}

function TaskMini({ title, meta }: { title: string; meta: string }) {
  return <label className="task-item"><input type="checkbox"/><span><strong>{title}</strong><small>{meta}</small></span></label>;
}
