import { useSyncExternalStore } from "react";
import { readText, remove, writeText } from "./storage";

// Talks to Cognito's public endpoint directly; the AWS SDK added most of the
// old bundle for the five calls below.
const ENDPOINT = `https://cognito-idp.${import.meta.env.VITE_AWS_REGION || "us-east-1"}.amazonaws.com/`;
const CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID as string;

const TOKEN_KEYS = ["accessToken", "idToken", "refreshToken"] as const;

export class AuthError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

interface AuthResult {
  AuthenticationResult?: { AccessToken: string; IdToken?: string; RefreshToken?: string };
}

const cognito = async <T>(action: string, body: object): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-amz-json-1.1",
        "X-Amz-Target": `AWSCognitoIdentityProviderService.${action}`,
      },
      body: JSON.stringify({ ClientId: CLIENT_ID, ...body }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new AuthError("Network", "Can't reach the sign-in service. Check your connection and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code = String(data.__type ?? "Unknown").split("#").pop()!;
    throw new AuthError(code, data.message || "Sign-in service error. Try again.");
  }
  return data as T;
};

// --- session -------------------------------------------------------------

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};

export const getEmail = () =>
  readText("refreshToken") || readText("accessToken") ? readText("email") : null;

export const useEmail = () => useSyncExternalStore(subscribe, getEmail);

const storeTokens = (result: AuthResult) => {
  const auth = result.AuthenticationResult;
  if (!auth) throw new AuthError("Challenge", "This account needs an extra sign-in step the app doesn't support.");
  writeText("accessToken", auth.AccessToken);
  if (auth.RefreshToken) writeText("refreshToken", auth.RefreshToken);
  if (!auth.IdToken) throw new AuthError("Unknown", "Sign-in service error. Try again.");
  writeText("idToken", auth.IdToken);
  return auth.IdToken;
};

export const signIn = async (email: string, password: string) => {
  const result = await cognito<AuthResult>("InitiateAuth", {
    AuthFlow: "USER_PASSWORD_AUTH",
    AuthParameters: { USERNAME: email, PASSWORD: password },
  });
  storeTokens(result);
  writeText("email", email);
  notify();
};

/** Ends the session only. Unsaved workout drafts stay on the device. */
export const signOut = () => {
  const email = readText("email");
  TOKEN_KEYS.forEach(remove);
  remove("email");
  remove("isAuthenticated");
  if (email) remove(`workouts:${email}`);
  notify();
};

export const signUp = (form: {
  email: string;
  password: string;
  name: string;
  gender: string;
  birthdate: string;
}) =>
  cognito("SignUp", {
    Username: form.email,
    Password: form.password,
    UserAttributes: [
      { Name: "email", Value: form.email },
      { Name: "name", Value: form.name },
      { Name: "gender", Value: form.gender },
      { Name: "birthdate", Value: form.birthdate },
    ],
  });

export const confirmSignUp = (email: string, code: string) =>
  cognito("ConfirmSignUp", { Username: email, ConfirmationCode: code });

export const resendCode = (email: string) => cognito("ResendConfirmationCode", { Username: email });

export const requestPasswordReset = (email: string) => cognito("ForgotPassword", { Username: email });

export const resetPassword = (email: string, code: string, password: string) =>
  cognito("ConfirmForgotPassword", { Username: email, ConfirmationCode: code, Password: password });

// --- tokens --------------------------------------------------------------

const expiresSoon = (token: string) => {
  try {
    const part = token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(part)).exp * 1000 < Date.now() + 60_000;
  } catch {
    return true;
  }
};

let refreshing: Promise<string> | null = null;

const refresh = async () => {
  const refreshToken = readText("refreshToken");
  if (!refreshToken) {
    signOut();
    throw new AuthError("NotAuthorizedException", "Your session ended. Sign in again.");
  }
  try {
    return storeTokens(
      await cognito<AuthResult>("InitiateAuth", {
        AuthFlow: "REFRESH_TOKEN_AUTH",
        AuthParameters: { REFRESH_TOKEN: refreshToken },
      }),
    );
  } catch (error) {
    // Only a real rejection ends the session; a dropped connection must not.
    if (error instanceof AuthError && error.code === "NotAuthorizedException") {
      signOut();
      throw new AuthError(error.code, "Your session ended. Sign in again.");
    }
    throw error;
  }
};

/**
 * The ID token, because it carries the email the API files workouts under.
 * Parallel callers share one refresh.
 */
export const getToken = async (force = false) => {
  const token = readText("idToken");
  if (token && !force && !expiresSoon(token)) return token;
  refreshing ??= refresh().finally(() => {
    refreshing = null;
  });
  return refreshing;
};
