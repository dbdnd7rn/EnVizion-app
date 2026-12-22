import { PageGrow } from "./navigationMotion";
import { themeAction, themeBackground, themeBorder, themeForeground, artworkColor } from "./themeColors";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  ActivityIndicator,
  AppState,
  Image,
  Linking,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import * as WebBrowser from "expo-web-browser";
import Svg, { Path } from "react-native-svg";
import { supabase } from "./supabase";
import { clearEmergencyOfflineSnapshotsForUser } from "./emergencyOffline";
import { withStartupTimeout } from "./startupTimeout";
import {
  MIN_PASSWORD_LENGTH,
  AUTH_REQUEST_TIMEOUT_MS,
  AUTH_STARTUP_TIMEOUT_MS,
  AuthTimeoutError,
  withAuthTimeout,
  isPasswordRecoveryCallback,
  normalizeEmail,
  parseAuthCallback,
  passwordValidationMessage,
} from "./authHelpers";
import { Brand, Button, C, Card, Heading, Icon, Page, S, Txt } from "./ui";
import { useAppearance } from "./appearance";

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  recoveryMode: boolean;
  authMessage: string;
  startupError: string;
  retryStartup: () => void;
  signIn: (email: string, password: string) => Promise<string | null>;
  signInWithGoogle: () => Promise<string | null>;
  signInWithGoogleIdToken: (idToken: string) => Promise<string | null>;
  signUp: (
    fullName: string,
    email: string,
    password: string,
  ) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  requestPasswordReset: (email: string) => Promise<string | null>;
  resendConfirmation: (email: string) => Promise<string | null>;
  completePasswordRecovery: (password: string) => Promise<string | null>;
  cancelPasswordRecovery: () => Promise<void>;
  clearAuthMessage: () => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

// Auth colors are separate from illustration paint and general card tints.
const AUTH_DARK = {
  panel: "#292433",
  panelBorder: "#52435F",
  input: "#383142",
  inputBorder: "#62516D",
  inputText: "#F5EEF9",
  placeholder: "#BCAFC7",
  heading: "#F0E4F7",
  label: "#DDC9EC",
  chip: "#342A40",
  chipBorder: "#594766",
  google: "#342D40",
  googlePressed: "#41354C",
  googleBorder: "#685773",
  googleText: "#F3EAF8",
  divider: "#5B4C66",
  decorationOne: "#362B45",
  decorationTwo: "#453451",
} as const;

function GoogleLogo({ size = 20 }: { size?: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path
        fill={artworkColor("#FFC107")}
        d="M43.611 20H42V20H24v8h11.303C33.654 32.657 29.223 36 24 36c-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-4Z"
      />
      <Path
        fill={artworkColor("#FF3D00")}
        d="m6.306 14.691 6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4c-7.682 0-14.344 4.337-17.694 10.691Z"
      />
      <Path
        fill={artworkColor("#4CAF50")}
        d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44Z"
      />
      <Path
        fill={artworkColor("#1976D2")}
        d="M43.611 20H42V20H24v8h11.303a12.03 12.03 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-4Z"
      />
    </Svg>
  );
}

WebBrowser.maybeCompleteAuthSession();

function redirectUrl(kind: "confirm" | "recovery") {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    const url = new URL(window.location.origin);
    url.searchParams.set("auth", kind);
    return url.toString();
  }

  return kind === "recovery"
    ? "envizionlife://auth/reset-password"
    : "envizionlife://auth/confirmed";
}

function isDefinitiveSessionError(error: { status?: number } | null) {
  return error?.status === 401 || error?.status === 403;
}

function authRequestFailure(error: unknown, action: "signup" | "signin" | "reset" | "resend" | "google"): string {
  if (error instanceof AuthTimeoutError) {
    if (action === "signup") {
      return "We couldn't confirm whether your account was created. Check your inbox, then try Sign in or Forgot your password before submitting another signup request.";
    }
    if (action === "google") {
      return "Google sign-in has taken too long. Close the sign-in window and try again.";
    }
    return "The request is taking too long. Check your connection and try again.";
  }
  return error instanceof Error && error.message
    ? error.message
    : "The request could not be completed. Please try again.";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [startupError, setStartupError] = useState("");
  const [startupAttempt, setStartupAttempt] = useState(0);
  const retryStartup = useCallback(() => {
    setStartupAttempt((attempt) => attempt + 1);
  }, []);

  const applyNativeAuthUrl = useCallback(async (url: string) => {
    const callback = parseAuthCallback(url);

    if (callback.error) {
      setAuthMessage(
        callback.errorDescription ||
          "This authentication link is invalid or has expired. Request a new link and try again.",
      );
      return;
    }

    if (!callback.accessToken || !callback.refreshToken) {
      return;
    }

    const { error } = await supabase.auth.setSession({
      access_token: callback.accessToken,
      refresh_token: callback.refreshToken,
    });

    if (error) {
      setAuthMessage(
        "This authentication link could not be completed. Request a new link and try again.",
      );
      return;
    }

    if (isPasswordRecoveryCallback(callback)) {
      setRecoveryMode(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let authChanged = false;
    setLoading(true);
    setStartupError("");

    async function bootstrap() {
      try {
        // Local storage / token refresh may stall on intermittent connections.
        // A timeout must not be treated as proof that a session is invalid.
        const { data, error: sessionError } = await withStartupTimeout(
          supabase.auth.getSession(),
          8000,
          "Restoring your account is taking longer than expected.",
        );
        if (!active || authChanged) return;
        if (sessionError) throw sessionError;

        if (data.session) {
          const { data: verified, error: verifyError } =
            await withStartupTimeout(
              supabase.auth.getUser(),
              8000,
              "Account verification is taking longer than expected.",
            );
          if (!active || authChanged) return;

          if (isDefinitiveSessionError(verifyError)) {
            // Only a definite 401/403 should clear a stored login.
            // Do not block the screen on a sign-out network request.
            void supabase.auth.signOut({ scope: "local" }).catch(() => {});
            setSession(null);
            setAuthMessage("Your session expired. Sign in again to continue.");
          } else if (verifyError || !verified.user) {
            throw verifyError ?? new Error("We could not verify your account.");
          } else {
            setSession(data.session);
          }
        } else {
          setSession(null);
        }

        if (
          Platform.OS === "web" &&
          typeof window !== "undefined" &&
          isPasswordRecoveryCallback(parseAuthCallback(window.location.href))
        ) {
          setRecoveryMode(true);
        }
      } catch (error) {
        if (active && !authChanged) {
          setStartupError(
            error instanceof Error
              ? error.message
              : "We could not prepare your account. Please try again.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void bootstrap();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event: AuthChangeEvent, nextSession: Session | null) => {
        if (!active || event === "INITIAL_SESSION") return;
        authChanged = true;
        setSession(nextSession);
        setStartupError("");

        if (event === "PASSWORD_RECOVERY") {
          setRecoveryMode(true);
        }
        if (event === "SIGNED_OUT") {
          setRecoveryMode(false);
        }
        setLoading(false);
      },
    );

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [startupAttempt]);

  useEffect(() => {
    if (Platform.OS === "web") return;

    let active = true;

    Linking.getInitialURL().then((url) => {
      if (active && url) void applyNativeAuthUrl(url);
    });

    const subscription = Linking.addEventListener("url", ({ url }) => {
      void applyNativeAuthUrl(url);
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, [applyNativeAuthUrl]);

  useEffect(() => {
    if (Platform.OS === "web") return;

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        supabase.auth.startAutoRefresh();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });

    return () => subscription.remove();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      recoveryMode,
      authMessage,
      startupError,
      retryStartup,
      async signIn(email, password) {
        setAuthMessage("");
        const { error } = await withAuthTimeout(
          supabase.auth.signInWithPassword({
            email: normalizeEmail(email),
            password,
          }),
          AUTH_REQUEST_TIMEOUT_MS,
        );
        return error?.message ?? null;
      },
      async signInWithGoogle() {
        setAuthMessage("");
        const returnUrl = redirectUrl("confirm");
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: returnUrl,
            skipBrowserRedirect: Platform.OS !== "web",
            queryParams: {
              access_type: "offline",
              prompt: "select_account",
            },
          },
        });

        if (error) return error.message;
        if (Platform.OS === "web") return null;
        if (!data.url) return "Google sign-in could not be started.";

        const result = await WebBrowser.openAuthSessionAsync(data.url, returnUrl);
        if (result.type === "cancel" || result.type === "dismiss") return null;
        if (result.type !== "success" || !result.url) {
          return "Google sign-in did not finish. Please try again.";
        }

        await applyNativeAuthUrl(result.url);
        return null;
      },
      async signInWithGoogleIdToken(idToken) {
        setAuthMessage("");
        const { error } = await supabase.auth.signInWithIdToken({
          provider: "google",
          token: idToken,
        });
        return error?.message ?? null;
      },
      async signUp(fullName, email, password) {
        setAuthMessage("");
        const passwordIssue = passwordValidationMessage(password);
        if (passwordIssue) {
          return { error: passwordIssue, needsConfirmation: false };
        }

        const { data, error } = await withAuthTimeout(
          supabase.auth.signUp({
            email: normalizeEmail(email),
            password,
            options: {
              data: { full_name: fullName.trim() },
              emailRedirectTo: redirectUrl("confirm"),
            },
          }),
          AUTH_REQUEST_TIMEOUT_MS,
        );

        return {
          error: error?.message ?? null,
          needsConfirmation: !data.session && Boolean(data.user),
        };
      },
      async requestPasswordReset(email) {
        setAuthMessage("");
        const { error } = await withAuthTimeout(
          supabase.auth.resetPasswordForEmail(
            normalizeEmail(email),
            { redirectTo: redirectUrl("recovery") },
          ),
          AUTH_REQUEST_TIMEOUT_MS,
        );
        return error?.message ?? null;
      },
      async resendConfirmation(email) {
        setAuthMessage("");
        const { error } = await withAuthTimeout(
          supabase.auth.resend({
            type: "signup",
            email: normalizeEmail(email),
            options: { emailRedirectTo: redirectUrl("confirm") },
          }),
          AUTH_REQUEST_TIMEOUT_MS,
        );
        return error?.message ?? null;
      },
      async completePasswordRecovery(password) {
        const passwordIssue = passwordValidationMessage(password);
        if (passwordIssue) return passwordIssue;

        const { error } = await supabase.auth.updateUser({ password });
        if (error) return error.message;

        setRecoveryMode(false);
        setAuthMessage("Password updated. Sign in again with your new password.");
        await supabase.auth.signOut({ scope: "global" });
        return null;
      },
      async cancelPasswordRecovery() {
        setRecoveryMode(false);
        await supabase.auth.signOut({ scope: "local" });
      },
      clearAuthMessage() {
        setAuthMessage("");
      },
      async signOut() {
        setRecoveryMode(false);
        setAuthMessage("");
        // Best-effort wipe of encrypted emergency snapshots before session ends.
        if (session?.user.id) {
          await clearEmergencyOfflineSnapshotsForUser(session.user.id).catch(() => {});
        }
        await supabase.auth.signOut();
      },
    }),
    [applyNativeAuthUrl, authMessage, loading, recoveryMode, retryStartup, session, startupError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("Missing AuthProvider");
  return context;
}

export function PasswordRecoveryScreen() {
  const {
    completePasswordRecovery,
    cancelPasswordRecovery,
  } = useAuth();
  const { dark } = useAppearance();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save() {
    setMessage("");

    const passwordIssue = passwordValidationMessage(password);
    if (passwordIssue) {
      setMessage(passwordIssue);
      return;
    }

    if (password !== confirm) {
      setMessage("The two passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const error = await completePasswordRecovery(password);
      if (error) setMessage(error);
    } finally {
      setBusy(false);
    }
  }

  const recoveryInputStyle = dark ? {
    backgroundColor: AUTH_DARK.input,
    borderColor: AUTH_DARK.inputBorder,
    color: AUTH_DARK.inputText,
  } : undefined;

  return (
    <Page>
      <View style={{ alignItems: "flex-start" }}>
        <Brand />
      </View>

      <Heading
        eyebrow="ACCOUNT RECOVERY"
        title="Choose a new password."
        body="Use a new password you have not used for this account before."
      />

      <Card style={{ gap: 15, backgroundColor: dark ? AUTH_DARK.panel : undefined,
        borderColor: dark ? AUTH_DARK.panelBorder : undefined }}>
        <View style={{ gap: 8 }}>
          <Text style={[S.h3, { fontSize: 13, color: dark ? AUTH_DARK.label : C.ink }]}>New password</Text>
          <TextInput
            accessibilityLabel="New password"
            value={password}
            onChangeText={setPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            secureTextEntry
            style={[S.input, recoveryInputStyle]}
            placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
            placeholderTextColor={dark ? AUTH_DARK.placeholder : themeForeground("#AAA0AF")}
          />
        </View>

        <View style={{ gap: 8 }}>
          <Text style={[S.h3, { fontSize: 13, color: dark ? AUTH_DARK.label : C.ink }]}>Confirm new password</Text>
          <TextInput
            accessibilityLabel="Confirm new password"
            value={confirm}
            onChangeText={setConfirm}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            secureTextEntry
            style={[S.input, recoveryInputStyle]}
            placeholder="Re-enter your password"
            placeholderTextColor={dark ? AUTH_DARK.placeholder : themeForeground("#AAA0AF")}
          />
        </View>

        {Boolean(message) && (
          <Text
            accessibilityRole="alert"
            style={[S.body, { color: C.rose }]}
          >
            {message}
          </Text>
        )}

        <Button
          title={busy ? "Updating password…" : "Update password"}
          disabled={busy}
          onPress={() => void save()}
        />
        <Button
          title="Cancel recovery"
          secondary
          disabled={busy}
          onPress={() => void cancelPasswordRecovery()}
        />
      </Card>

      <Txt style={[S.small, { textAlign: "center" }]}>
        For security, EnVizion Life signs you out after the password is changed.
        Sign in again using the new password.
      </Txt>
    </Page>
  );
}


function AuthBrandStatic() {
  const { dark } = useAppearance();
  // Login decoration stays motionless on mobile and web.
  return (
    <View style={{ alignItems: "center", gap: 9, paddingTop: 26, paddingBottom: 8, overflow: "hidden" }}>
      <View pointerEvents="none" style={{ position: "absolute", top: -28, left: -20, width: 176, height: 98 }}>
        <Svg width="100%" height="100%" viewBox="0 0 176 98" preserveAspectRatio="none">
          <Path d="M0 0H176C155 24 137 35 103 37C65 40 59 81 0 98Z" fill={themeBackground("#F0DDF9")} />
          <Path d="M0 0H139C106 41 74 24 44 68C30 85 18 90 0 96Z" fill={themeBackground("#E9C9F5")} />
        </Svg>
      </View>
      <Image source={require("../assets/envizion-original.png")} resizeMode="contain"
        accessibilityLabel="EnVizion Life logo" style={{ width: 218, height: 116 }} />
      <View style={{
        flexDirection: "row", alignItems: "center", gap: 8,
        paddingHorizontal: 15, paddingVertical: 8, borderRadius: 30,
        backgroundColor: dark ? AUTH_DARK.chip : themeBackground("#F5E9FA"), borderColor: dark ? AUTH_DARK.chipBorder : themeBorder("#E9D8F0"), borderWidth: 1,
      }}>
        <Icon name="shield-checkmark-outline" size={14} color={C.purple} />
        <Text style={[S.eyebrow, { fontSize: 10, letterSpacing: 1.6, color: C.purple }]}>
          YOUR CARE. CONNECTED.
        </Text>
      </View>
    </View>
  );
}

export function AuthScreen() {
  const {
    signIn,
    signInWithGoogle,
    signUp,
    requestPasswordReset,
    resendConfirmation,
    authMessage,
    clearAuthMessage,
  } = useAuth();
  const { dark } = useAppearance();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState("");

  useEffect(() => {
    if (authMessage) setMessage(authMessage);
  }, [authMessage]);

  function switchMode(nextMode: "signin" | "signup" | "forgot") {
    setMode(nextMode);
    setShowPassword(false);
    setMessage("");
    setPassword("");
    clearAuthMessage();
  }

  async function submit() {
    if (busy || googleBusy) return;
    setMessage("");

    if (mode === "forgot") {
      if (!email.trim()) {
        setMessage("Enter your email address.");
        return;
      }

      setBusy(true);
      try {
        const error = await requestPasswordReset(email);
        if (error) {
          setMessage(error);
        } else {
          setMessage(
            "If an EnVizion Life account exists for that email, a password-reset link has been sent.",
          );
        }
      } catch (error) {
        setMessage(authRequestFailure(error, "reset"));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (
      !email.trim() ||
      !password ||
      (mode === "signup" && !fullName.trim())
    ) {
      setMessage(
        mode === "signup"
          ? "Enter your name, email, and password."
          : "Enter your email and password.",
      );
      return;
    }

    if (mode === "signup") {
      const passwordIssue = passwordValidationMessage(password);
      if (passwordIssue) {
        setMessage(passwordIssue);
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === "signin") {
        const error = await signIn(email, password);
        if (error) {
          if (error.toLowerCase().includes("email not confirmed")) {
            setPendingConfirmationEmail(normalizeEmail(email));
            setMessage(
              "Your email address still needs confirmation. Check your inbox and spam folder, or request a new confirmation email below.",
            );
          } else {
            setPendingConfirmationEmail("");
            setMessage(error);
          }
        }
      } else {
        const result = await signUp(fullName, email, password);
        if (result.error) {
          setMessage(result.error);
        } else if (result.needsConfirmation) {
          setPendingConfirmationEmail("");
          setMessage(
            "Account request accepted. Check your inbox and spam folder, then return here and sign in. If this address already has an account, use your existing password instead.",
          );
          setMode("signin");
          setPassword("");
        }
      }
    } catch (error) {
      setMessage(authRequestFailure(error, mode === "signup" ? "signup" : "signin"));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (!pendingConfirmationEmail) return;

    setBusy(true);
    setMessage("");
    try {
      const error = await resendConfirmation(pendingConfirmationEmail);
      setMessage(
        error
          ? error
          : "Request accepted. If this account is still awaiting confirmation, a new email will be sent. Check your spam folder too. If you already confirmed this address, sign in with your password instead.",
      );
    } catch (error) {
      setMessage(authRequestFailure(error, "resend"));
    } finally {
      setBusy(false);
    }
  }

  async function continueWithGoogle() {
    setGoogleBusy(true);
    setMessage("");
    try {
      const error = await signInWithGoogle();
      if (error) setMessage(error);
    } catch (error) {
      setMessage(authRequestFailure(error, "google"));
    } finally {
      setGoogleBusy(false);
    }
  }


  const successMessage =
    message.toLowerCase().includes("check your email") ||
    message.toLowerCase().includes("has been sent") ||
    message.toLowerCase().includes("password updated") ||
    message.toLowerCase().includes("account request accepted") ||
    message.toLowerCase().includes("request accepted");

  const authInputStyle = {
    borderRadius: 23, minHeight: 56,
    backgroundColor: dark ? AUTH_DARK.input : themeBackground("#FFFAFF"),
    borderColor: dark ? AUTH_DARK.inputBorder : themeBorder("#E2CDEB"),
    color: dark ? AUTH_DARK.inputText : C.ink,
    shadowOpacity: dark ? 0 : 0.025, fontSize: 16, paddingHorizontal: 18,
  };
  const authPlaceholderColor = dark ? AUTH_DARK.placeholder : themeForeground("#AAA0AF");

  return (
    <Page>
      <AuthBrandStatic />
      <PageGrow value={mode} style={{ gap: 20 }}>

      <View style={{ alignItems: "center", paddingBottom: 5 }}>
        <Text accessibilityRole="header" style={{
          fontFamily: "Lora_500Medium", fontSize: 33, lineHeight: 46,
          textAlign: "center", letterSpacing: -1, color: dark ? AUTH_DARK.heading : C.ink,
        }}>
          {mode === "signin" ? (
            <>Care starts <Text style={{ color: C.purple }}>here.</Text></>
          ) : mode === "signup" ? (
            <>Join your <Text style={{ color: C.purple }}>care circle.</Text></>
          ) : (
            <>Welcome <Text style={{ color: C.purple }}>back.</Text></>
          )}
        </Text>
      </View>
      <Card style={{
        gap: 18, padding: 22, paddingTop: 30, borderRadius: 34,
        backgroundColor: dark ? AUTH_DARK.panel : themeBackground("#FFFCFF"),
        borderColor: dark ? AUTH_DARK.panelBorder : themeBorder("#EBD7F3"),
        shadowColor: dark ? "#000000" : "#35223F",
        shadowOpacity: dark ? 0.21 : 0.10, shadowRadius: 26, shadowOffset: { width: 0, height: 12 },
        elevation: 3,
      }}>
        <View pointerEvents="none" style={{ position: "absolute", right: 0, top: 0, width: 240, height: 118 }}>
          <Svg width="100%" height="100%" viewBox="0 0 240 118" preserveAspectRatio="none">
            <Path d="M36 0H240V116C205 78 174 84 150 66C113 39 90 0 36 0Z" fill={dark ? AUTH_DARK.decorationOne : themeBackground("#F3E5FA")} />
            <Path d="M136 0H240V66C205 58 193 34 177 23C166 15 151 7 136 0Z" fill={dark ? AUTH_DARK.decorationTwo : themeBackground("#ECD5F8")} />
          </Svg>
        </View>
        <View style={[S.between, { marginBottom: 4 }]}>
          <Text style={[S.h3, { fontSize: 23, lineHeight: 29, letterSpacing: -0.6, color: dark ? AUTH_DARK.heading : C.ink }]}>
            {mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Account recovery"}
          </Text>
          <View style={{
            width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center",
            backgroundColor: dark ? "#42344F" : themeBackground("#F0DAFA"),
          }}>
            <Icon name="lock-closed-outline" size={20} color={C.purple} />
          </View>
        </View>
        {mode === "signup" && (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}><Icon name="person-outline" size={18} color={C.purple} /><Text style={[S.h3, { fontSize: 14, color: dark ? AUTH_DARK.label : C.ink }]}>Your name</Text></View>
            <TextInput
              accessibilityLabel="Your name"
              value={fullName}
              onChangeText={setFullName}
              autoComplete="name"
              style={[S.input, authInputStyle]}
              placeholder="Your name"
              placeholderTextColor={authPlaceholderColor}
            />
          </View>
        )}

        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}><Icon name="mail-outline" size={18} color={C.purple} /><Text style={[S.h3, { fontSize: 14, color: dark ? AUTH_DARK.label : C.ink }]}>Email address</Text></View>
          <TextInput
            accessibilityLabel="Email address"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            style={[S.input, authInputStyle]}
            placeholder="you@example.com"
            placeholderTextColor={authPlaceholderColor}
          />
        </View>

        {mode !== "forgot" && (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}><Icon name="lock-closed-outline" size={18} color={C.purple} /><Text style={[S.h3, { fontSize: 14, color: dark ? AUTH_DARK.label : C.ink }]}>Password</Text></View>
            <View style={{ position: "relative" }}>
            <TextInput
              accessibilityLabel="Password"
              value={password}
              onChangeText={setPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              secureTextEntry={!showPassword}
              style={[S.input, authInputStyle, { paddingRight: 56 }]}
              returnKeyType="go"
              onSubmitEditing={() => void submit()}
              placeholder={
                mode === "signup"
                  ? `At least ${MIN_PASSWORD_LENGTH} characters`
                  : "Your password"
              }
              placeholderTextColor={authPlaceholderColor}
            />
            <Pressable accessibilityRole="button" accessibilityLabel={showPassword ? "Hide password" : "Show password"}
              onPress={() => setShowPassword(value => !value)}
              style={{ position: "absolute", right: 4, top: 4, width: 46, minHeight: 46, alignItems: "center", justifyContent: "center" }}>
              <Icon name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color={C.muted} />
            </Pressable>
            </View>
          </View>
        )}

        {Boolean(message) && (
          <Text
            accessibilityRole="alert"
            style={[S.body, { color: successMessage ? C.green : C.rose }]}
          >
            {message}
          </Text>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send recovery link"}
          accessibilityState={{ disabled: busy || googleBusy }}
          disabled={busy || googleBusy}
          onPress={() => void submit()}
          style={({ pressed }) => ({
            minHeight: 58, borderRadius: 30, overflow: "hidden",
            flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 11,
            backgroundColor: themeAction("#7D218E"),
            opacity: busy || googleBusy ? 0.5 : pressed ? 0.82 : 1,
            shadowColor: themeForeground("#70338F"), shadowOpacity: 0.14,
            shadowOffset: { width: 0, height: 6 }, shadowRadius: 10, elevation: 2,
          })}
        >
          <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, left: 0, bottom: 0 }}>
            <Svg width="100%" height="100%" viewBox="0 0 360 58" preserveAspectRatio="none">
              <Path d="M0 0H360V58H0Z" fill={dark ? "#8253AD" : themeAction("#791787")} />
              <Path d="M0 0H150C117 14 107 32 62 35C35 37 24 48 0 58Z" fill={dark ? "#9866BB" : themeAction("#8B34A2")} />
              <Path d="M260 58C305 27 330 44 360 12V58Z" fill={dark ? "#73499D" : themeAction("#9B38B0")} />
            </Svg>
          </View>
          <Icon name="arrow-forward" size={21} color={themeForeground("#FFFFFF")} />
          <Text style={[S.h3, { fontSize: 16, color: themeForeground("#FFFFFF") }]}>
            {busy ? mode === "signin" ? "Signing in…" : mode === "signup" ? "Creating account…" : "Sending recovery link…"
              : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send recovery link"}
          </Text>
        </Pressable>

        {mode !== "forgot" && (
          <>
            <View
              accessibilityElementsHidden
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <View style={{ height: 1, flex: 1, backgroundColor: dark ? AUTH_DARK.divider : C.line }} />
              <Text style={[S.small, { color: C.muted }]}>or</Text>
              <View style={{ height: 1, flex: 1, backgroundColor: dark ? AUTH_DARK.divider : C.line }} />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                mode === "signup" ? "Sign up with Google" : "Sign in with Google"
              }
              disabled={busy || googleBusy}
              onPress={() => void continueWithGoogle()}
              style={({ pressed }) => ({
                minHeight: 56,
                borderRadius: 26,
                borderWidth: 1,
                borderColor: dark ? AUTH_DARK.googleBorder : themeBorder("#DFC4EE"),
                backgroundColor: dark ? (pressed ? AUTH_DARK.googlePressed : AUTH_DARK.google) : (pressed ? themeBackground("#F5E9FA") : themeBackground("#FFFAFF")),
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 11,
                opacity: busy || googleBusy ? 0.55 : 1,
              })}
            >
              <View
                style={{
                  width: 26,
                  height: 26,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <GoogleLogo size={22} />
              </View>
              <Text style={[S.h3, { color: dark ? AUTH_DARK.googleText : C.ink, fontSize: 14 }]}>
                {googleBusy
                  ? "Opening Google…"
                  : mode === "signup"
                    ? "Sign up with Google"
                    : "Sign in with Google"}
              </Text>
            </Pressable>
          </>
        )}

        {mode === "signin" && pendingConfirmationEmail && (
          <Button
            title="Resend confirmation email"
            secondary
            disabled={busy}
            onPress={() => void resend()}
          />
        )}
      </Card>

      {mode === "signin" && (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={() => switchMode("forgot")}
            style={{
              minHeight: 44,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Text style={[S.h3, { color: C.purple, fontSize: 14 }]}>Forgot your password?</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => switchMode("signup")}
            style={{
              minHeight: 44,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Text style={[S.body, { color: C.ink, fontSize: 14 }]}>
              New to EnVizion Life? <Text style={{ color: C.purple, fontFamily: "DMSans_700Bold" }}>Create an account</Text>
            </Text>
          </Pressable>
        </>
      )}

      {mode === "signup" && (
        <Pressable
          accessibilityRole="button"
          onPress={() => switchMode("signin")}
          style={{
            minHeight: 44,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Text style={[S.h3, { color: C.purple, fontSize: 13 }]}>
            Already have an account? Sign in
          </Text>
        </Pressable>
      )}

      {mode === "forgot" && (
        <Pressable
          accessibilityRole="button"
          onPress={() => switchMode("signin")}
          style={{
            minHeight: 44,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Text style={[S.h3, { color: C.purple, fontSize: 13 }]}>
            Back to sign in
          </Text>
        </Pressable>
      )}

      {(busy || googleBusy) && <ActivityIndicator color={C.purple} />}
      </PageGrow>

    </Page>
  );
}