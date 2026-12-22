import { FormEvent, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Briefcase, CheckCircle2, GraduationCap, KeyRound, Mail, MailCheck, Phone, Presentation, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { dashboardFor, useUserRole } from "@/hooks/useUserRole";
import AuthShell, { AuthCard } from "@/components/auth/AuthShell";
import OAuthButtons from "@/components/auth/OAuthButtons";
import { EmailField, PasswordField, ProblemAlert } from "@/components/auth/fields";
import { credentials, fieldErrorsFrom, readable, type CredentialField } from "@/components/auth/credentials";
import { z } from "zod";

/**
 * Sign in.
 *
 * Registration lives at `/register` and its two role variants; this page no
 * longer contains any of it. The split is not cosmetic — the previous page asked
 * a person to choose between "sign in" and "create an account" before they had
 * done either, and the register half of it carried a role picker that had to be
 * explained away in a disclaimer. Signing in is one job and it is now the only
 * thing this page does.
 *
 * The role picker is gone from here entirely, but nothing about the security
 * model changed when it moved: what the register forms send is an *intent*, every
 * account created is a student account, and only an administrator approving a
 * request in `role_requests` ever changes a role. `/register/faculty` says so on
 * the page rather than implying it.
 */

/* The three register forms, offered as the three doors they are. `student` is
   the bare path and the default. */
const REGISTER_LINKS = [
  {
    to: "/register",
    icon: GraduationCap,
    title: "Student",
    body: "Free, and available straight away.",
  },
  {
    to: "/register/faculty",
    icon: Presentation,
    title: "Professor / teacher",
    body: "Author course material, once approved.",
  },
  {
    to: "/register/industry",
    icon: Briefcase,
    title: "Industry professional",
    body: "Contribute real-world cases, once approved.",
  },
];

const emailOnly = z.object({
  email: credentials.shape.email,
});

const phoneSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/[\s\-()]/g, ""))
  .refine((val) => /^\+[1-9]\d{6,14}$/.test(val), {
    message: "Include country code in E.164 format (e.g. +919876543210 or +15551234567).",
  });

const Auth = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [signInMethod, setSignInMethod] = useState<"email" | "phone">("email");
  const [view, setView] = useState<"signin" | "forgot" | "reset">("signin");
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);
  const [resetComplete, setResetComplete] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<CredentialField | "confirmPassword" | "phone" | "otp", string>>
  >({});
  const [busy, setBusy] = useState(false);

  const {
    signIn,
    sendPhoneOtp,
    verifyPhoneOtp,
    sendPasswordReset,
    updatePassword,
    isRecovery,
    user,
    isLoading: authLoading,
  } = useAuth();
  const { role, isLoading: roleLoading } = useUserRole();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const isResetMode = isRecovery || searchParams.get("mode") === "reset" || view === "reset";

  useEffect(() => {
    if (isRecovery || searchParams.get("mode") === "reset") {
      setView("reset");
    }
  }, [isRecovery, searchParams]);

  /* Only same-origin paths are honoured, so a crafted ?next= cannot bounce
     someone to another site with a fresh session in hand. */
  const nextParam = searchParams.get("next");
  const safeNext =
    nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : null;
  /* Carried on to the register links, so signing up from a guarded page still
     lands on the page the person was trying to reach. */
  const registerSuffix = safeNext ? `?next=${encodeURIComponent(safeNext)}` : "";

  /* Already signed in — including arriving back from a confirmation link.
     Pause automatic navigation while finishing a password reset so the user can
     type their new password first. */
  const destination = safeNext ?? dashboardFor(role);
  useEffect(() => {
    if (authLoading || roleLoading || isResetMode) return;
    if (user) navigate(destination, { replace: true });
  }, [authLoading, roleLoading, isResetMode, user, destination, navigate]);

  /* This page used to host registration behind `?mode=signup`. Anything already
     pointing at that — a bookmark, an email, a screenshot someone typed out —
     lands on the student form instead of a sign-in page that ignores the
     parameter. Rendered as a redirect rather than an effect so it happens before
     the sign-in form paints. */
  if (searchParams.get("mode") === "signup") {
    return <Navigate to={`/register${registerSuffix}`} replace />;
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setProblem(null);
    setFieldErrors({});

    const parsed = credentials.safeParse({ email, password });
    if (!parsed.success) {
      setFieldErrors(fieldErrorsFrom(parsed.error));
      return;
    }

    setBusy(true);
    try {
      const { error } = await signIn(parsed.data.email, parsed.data.password);
      if (error) setProblem(readable(error.message, "signin"));
      /* On success the auth listener fires and the effect above navigates. */
    } catch (cause) {
      setProblem(
        cause instanceof Error
          ? `Could not reach the server: ${cause.message}`
          : "Could not reach the server. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const submitForgot = async (event: FormEvent) => {
    event.preventDefault();
    setProblem(null);
    setFieldErrors({});
    setResetSentTo(null);

    const parsed = emailOnly.safeParse({ email });
    if (!parsed.success) {
      setFieldErrors(fieldErrorsFrom(parsed.error));
      return;
    }

    setBusy(true);
    try {
      const { error } = await sendPasswordReset(parsed.data.email);
      if (error) {
        setProblem(readable(error.message, "reset"));
      } else {
        setResetSentTo(parsed.data.email);
      }
    } catch (cause) {
      setProblem(
        cause instanceof Error
          ? `Could not reach the server: ${cause.message}`
          : "Could not reach the server. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const submitResetPassword = async (event: FormEvent) => {
    event.preventDefault();
    setProblem(null);
    setFieldErrors({});

    if (password.length < 6) {
      setFieldErrors({ password: "Passwords need at least 6 characters." });
      return;
    }
    if (password !== confirmPassword) {
      setFieldErrors({ confirmPassword: "Passwords do not match." });
      return;
    }

    setBusy(true);
    try {
      const { error } = await updatePassword(password);
      if (error) {
        setProblem(readable(error.message, "reset"));
      } else {
        setResetComplete(true);
        setPassword("");
        setConfirmPassword("");
        setTimeout(() => navigate(destination, { replace: true }), 1200);
      }
    } catch (cause) {
      setProblem(
        cause instanceof Error
          ? `Could not reach the server: ${cause.message}`
          : "Could not reach the server. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const switchView = (nextView: "signin" | "forgot" | "reset") => {
    setProblem(null);
    setFieldErrors({});
    setResetSentTo(null);
    setResetComplete(false);
    setView(nextView);
    if (nextView !== "reset" && searchParams.get("mode") === "reset") {
      navigate("/auth", { replace: true });
    }
  };

  return (
    <AuthShell title={view === "forgot" ? "Reset password" : view === "reset" ? "Set new password" : "Sign in"}>
      <AuthCard>
        {view === "forgot" ? (
          <>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => switchView("signin")}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                Back to sign in
              </button>
              <h1 className="text-xl font-semibold tracking-tight">Forgot your password?</h1>
              <p className="text-sm text-muted-foreground">
                Enter your account email and we will send you a password reset link.
              </p>
            </div>

            {resetSentTo ? (
              <Alert className="mt-6 border-primary/30 bg-primary/10 text-foreground">
                <MailCheck className="h-4 w-4 text-primary" aria-hidden />
                <AlertDescription className="text-xs leading-relaxed">
                  Password reset link sent to <strong>{resetSentTo}</strong>. Open the link in your inbox (or spam folder) to choose a new password.
                </AlertDescription>
              </Alert>
            ) : (
              <form onSubmit={submitForgot} className="mt-6 space-y-4" noValidate>
                <EmailField value={email} onChange={setEmail} error={fieldErrors.email} />
                <ProblemAlert problem={problem} />

                <Button
                  type="submit"
                  disabled={busy}
                  className="gradient-primary shadow-primary h-11 w-full text-primary-foreground"
                >
                  {busy ? "Sending reset link…" : "Send reset link"}
                </Button>
              </form>
            )}
          </>
        ) : view === "reset" ? (
          <>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => switchView("signin")}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                Back to sign in
              </button>
              <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
                <KeyRound className="h-5 w-5 text-primary" aria-hidden />
                Set a new password
              </h1>
              <p className="text-sm text-muted-foreground">
                Choose a new password for your EduVerse account.
              </p>
            </div>

            {resetComplete ? (
              <Alert className="mt-6 border-primary/30 bg-primary/10 text-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden />
                <AlertDescription className="text-xs leading-relaxed">
                  Your password has been updated. Redirecting you into EduVerse…
                </AlertDescription>
              </Alert>
            ) : !user ? (
              <Alert className="mt-6" variant="destructive">
                <AlertDescription className="text-xs leading-relaxed">
                  This reset session has expired or is invalid. Request a new password reset link.
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => switchView("forgot")}
                    className="mt-3 block"
                  >
                    Request new reset link
                  </Button>
                </AlertDescription>
              </Alert>
            ) : (
              <form onSubmit={submitResetPassword} className="mt-6 space-y-4" noValidate>
                <PasswordField
                  value={password}
                  onChange={setPassword}
                  error={fieldErrors.password}
                  mode="signup"
                />
                <div className="space-y-1.5">
                  <label htmlFor="confirm-password" className="text-xs font-medium text-foreground">
                    Confirm new password
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    autoComplete="new-password"
                    className="flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  />
                  {fieldErrors.confirmPassword ? (
                    <p className="text-xs text-destructive">{fieldErrors.confirmPassword}</p>
                  ) : null}
                </div>
                <ProblemAlert problem={problem} />

                <Button
                  type="submit"
                  disabled={busy}
                  className="gradient-primary shadow-primary h-11 w-full text-primary-foreground"
                >
                  {busy ? "Updating password…" : "Update password"}
                </Button>
              </form>
            )}
          </>
        ) : (
          <>
            <div className="space-y-1.5">
              <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
              <p className="text-sm text-muted-foreground">Pick up where you left off.</p>
            </div>

            <div className="mt-6">
              <OAuthButtons onProblem={setProblem} />
            </div>

            <div className="relative my-6">
              <Separator />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-3 text-xs text-muted-foreground">
                or sign in with
              </span>
            </div>

            <Tabs
              value={signInMethod}
              onValueChange={(next) => {
                setSignInMethod(next as "email" | "phone");
                setProblem(null);
                setFieldErrors({});
              }}
              className="space-y-4"
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="email" className="gap-1.5 text-xs">
                  <Mail className="h-3.5 w-3.5" aria-hidden />
                  Email
                </TabsTrigger>
                <TabsTrigger value="phone" className="gap-1.5 text-xs">
                  <Phone className="h-3.5 w-3.5" aria-hidden />
                  Phone OTP
                </TabsTrigger>
              </TabsList>

              <TabsContent value="email" className="mt-0">
                <form onSubmit={submit} className="space-y-4" noValidate>
                  <EmailField value={email} onChange={setEmail} error={fieldErrors.email} />
                  <div className="space-y-1.5">
                    <PasswordField
                      value={password}
                      onChange={setPassword}
                      error={fieldErrors.password}
                      mode="signin"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => switchView("forgot")}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                  </div>
                  <ProblemAlert problem={problem} />

                  <Button
                    type="submit"
                    disabled={busy}
                    className="gradient-primary shadow-primary h-11 w-full text-primary-foreground"
                  >
                    {busy ? "Signing in…" : "Sign in"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="phone" className="mt-0">
                {!otpSentTo ? (
                  <form
                    onSubmit={async (event) => {
                      event.preventDefault();
                      setProblem(null);
                      setFieldErrors({});

                      const parsedPhone = phoneSchema.safeParse(phone);
                      if (!parsedPhone.success) {
                        setFieldErrors({ phone: parsedPhone.error.issues[0]?.message });
                        return;
                      }

                      setBusy(true);
                      try {
                        const { error } = await sendPhoneOtp(parsedPhone.data);
                        if (error) {
                          setProblem(readable(error.message, "phone"));
                        } else {
                          setOtp("");
                          setOtpSentTo(parsedPhone.data);
                        }
                      } catch (cause) {
                        setProblem(
                          cause instanceof Error
                            ? `Could not send OTP: ${cause.message}`
                            : "Could not reach the server. Check your connection and try again.",
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="space-y-4"
                    noValidate
                  >
                    <div className="space-y-1.5">
                      <Label htmlFor="phone" className="flex items-center gap-2 text-xs">
                        <Phone className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                        Phone number
                      </Label>
                      <Input
                        id="phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        autoComplete="tel"
                        className="h-11"
                        aria-invalid={Boolean(fieldErrors.phone)}
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Include your country code (for example, +91 or +1). We will text you a 6-digit login code.
                      </p>
                      {fieldErrors.phone ? (
                        <p className="text-xs text-destructive">{fieldErrors.phone}</p>
                      ) : null}
                    </div>
                    <ProblemAlert problem={problem} />

                    <Button
                      type="submit"
                      disabled={busy}
                      className="gradient-primary shadow-primary h-11 w-full text-primary-foreground"
                    >
                      {busy ? "Sending OTP…" : "Send OTP"}
                    </Button>
                  </form>
                ) : (
                  <form
                    onSubmit={async (event) => {
                      event.preventDefault();
                      setProblem(null);
                      setFieldErrors({});

                      const cleanCode = otp.trim();
                      if (!/^\d{4,8}$/.test(cleanCode)) {
                        setFieldErrors({ otp: "Enter the numeric verification code from your SMS." });
                        return;
                      }

                      setBusy(true);
                      try {
                        const { error } = await verifyPhoneOtp(otpSentTo, cleanCode);
                        if (error) {
                          setProblem(readable(error.message, "phone"));
                        }
                      } catch (cause) {
                        setProblem(
                          cause instanceof Error
                            ? `Verification failed: ${cause.message}`
                            : "Could not verify the OTP. Please try again.",
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="space-y-4"
                    noValidate
                  >
                    <Alert className="border-primary/30 bg-primary/10 text-foreground">
                      <AlertDescription className="text-xs leading-relaxed">
                        Code sent to <strong>{otpSentTo}</strong>.
                      </AlertDescription>
                    </Alert>

                    <div className="space-y-1.5">
                      <Label htmlFor="phone-otp" className="text-xs">
                        6-digit SMS code
                      </Label>
                      <Input
                        id="phone-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        placeholder="123456"
                        className="h-11 font-mono tracking-widest"
                        aria-invalid={Boolean(fieldErrors.otp)}
                      />
                      {fieldErrors.otp ? (
                        <p className="text-xs text-destructive">{fieldErrors.otp}</p>
                      ) : null}
                    </div>
                    <ProblemAlert problem={problem} />

                    <Button
                      type="submit"
                      disabled={busy}
                      className="gradient-primary shadow-primary h-11 w-full text-primary-foreground"
                    >
                      {busy ? "Verifying…" : "Verify & Sign in"}
                    </Button>

                    <div className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setOtpSentTo(null);
                          setOtp("");
                          setProblem(null);
                        }}
                        className="text-muted-foreground hover:text-foreground hover:underline"
                      >
                        Change number
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setProblem(null);
                          setBusy(true);
                          const { error } = await sendPhoneOtp(otpSentTo);
                          if (error) setProblem(readable(error.message, "phone"));
                          setBusy(false);
                        }}
                        className="font-medium text-primary hover:underline"
                      >
                        Resend OTP
                      </button>
                    </div>
                  </form>
                )}
              </TabsContent>
            </Tabs>
          </>
        )}
      </AuthCard>

      {/* ------------------------------------------------ the three doors ---- */}
      <div className="mt-6">
        <div className="relative mb-4">
          <Separator />
          {/* `bg-background`, not `bg-transparent`: this divider sits on the page
              rather than inside the card, and the rule has to be masked behind the
              text or it runs straight through it. */}
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-background px-3 text-xs text-muted-foreground">
            new to EduVerse?
          </span>
        </div>

        <ul className="space-y-2">
          {REGISTER_LINKS.map((option) => (
            <li key={option.to}>
              <Link
                to={`${option.to}${registerSuffix}`}
                className="group flex items-center gap-3 rounded-xl border border-border/70 p-3 transition-colors hover:border-primary/40 hover:bg-primary/5"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10">
                  <option.icon className="h-4 w-4 text-primary" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-tight">Register as {option.title.toLowerCase()}</span>
                  <span className="block text-xs leading-relaxed text-muted-foreground">
                    {option.body}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <p className="mx-auto mt-4 flex max-w-sm items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
        <span className="text-left">
          Every new account starts as a student account. Faculty, industry and reviewer access is
          granted only by an administrator, never by the browser.
        </span>
      </p>
    </AuthShell>
  );
};

export default Auth;
