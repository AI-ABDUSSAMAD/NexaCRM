from pathlib import Path

p = Path("src/App.tsx")
s = p.read_text()

def replace_once(old: str, new: str, label: str) -> None:
    global s
    if old not in s:
        raise SystemExit(f"{label} not found")
    s = s.replace(old, new, 1)

replace_once(
    'import { FormEvent, ReactNode, useMemo, useState } from "react";',
    'import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";',
    "React import",
)

replace_once(
    '} from "lucide-react";\n',
    '} from "lucide-react";\nimport { restoreNexaSession, signInNexa, signOutNexa } from "./lib/auth";\n',
    "Lucide import",
)

replace_once(
    '  const [email, setEmail] = useState(account.email);\n  const [password, setPassword] = useState(account.password);',
    '  const [email, setEmail] = useState("");\n  const [password, setPassword] = useState("");',
    "credential state",
)

replace_once(
    '  const [loading, setLoading] = useState(false);',
    '  const [loading, setLoading] = useState(false);\n  const [authError, setAuthError] = useState("");',
    "loading state",
)

replace_once(
    '  const otpValid = useMemo(() => /^\\d{6}$/.test(otp), [otp]);',
    '''  const otpValid = useMemo(() => /^\\d{6}$/.test(otp), [otp]);

  useEffect(() => {
    let active = true;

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

    return () => {
      active = false;
    };
  }, []);''',
    "session restore",
)

replace_once(
    '    setEmail(nextAccount.email);\n    setPassword(nextAccount.password);',
    '    setEmail("");\n    setPassword("");',
    "account selector credentials",
)

replace_once(
    '''  function submit(event: FormEvent) {
    event.preventDefault();
    if (!validate()) return;
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      setMfaOpen(true);
    }, 650);
  }''',
    '''  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setAuthError("");

    try {
      const context = await signInNexa(email.trim(), password);
      setEmail(context.email);
      setAccountType(context.accountType);
      setBusinessModel(context.businessModel);
      setPassword("");
      setSignedIn(true);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Unable to sign in to NexaCRM.");
    } finally {
      setLoading(false);
    }
  }''',
    "submit function",
)

replace_once(
    '        onLogout={() => { setSignedIn(false); setOtp(""); }}',
    '        onLogout={() => { void signOutNexa().finally(() => { setSignedIn(false); setOtp(""); setPassword(""); }); }}',
    "logout handler",
)

replace_once(
    '{loading ? <><span className="spinner"/>Verifying account...</> : <>Continue as {account.shortLabel}<ArrowRight size={18}/></>}',
    '{loading ? <><span className="spinner"/>Signing in...</> : <>Sign in securely<ArrowRight size={18}/></>}',
    "login button",
)

replace_once(
    '<button className="passkey-button" type="button"><Fingerprint size={19}/>Sign in with a passkey</button>',
    '<button className="passkey-button" type="button" disabled title="Passkeys are not configured yet"><Fingerprint size={19}/>Passkey sign-in coming later</button>',
    "passkey button",
)

replace_once(
    '''            <div className="demo-credential-card">
              <div><ShieldCheck size={16}/><strong>Demo account</strong></div>
              <span>Email: <code>{account.email}</code></span>
              <span>Password: <code>{account.password}</code></span>
              <small>Frontend simulation only. Production credentials must be verified by the backend.</small>
            </div>''',
    '''            {authError && <p className="field-error">{authError}</p>}
            <div className="demo-credential-card">
              <div><ShieldCheck size={16}/><strong>Supabase authentication</strong></div>
              <span>Use an active NexaCRM account created in Supabase Auth.</span>
              <small>Your organization, role and business model are loaded from protected CRM tables after sign-in.</small>
            </div>''',
    "demo credential card",
)

replace_once(
    '<div className="profile-popover-row"><ShieldCheck size={16}/><span>MFA</span><strong>Verified</strong></div>',
    '<div className="profile-popover-row"><ShieldCheck size={16}/><span>Auth</span><strong>Supabase session</strong></div>',
    "profile auth row",
)

p.write_text(s)
print("NexaCRM App.tsx patched for Supabase Auth")
