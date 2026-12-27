import type { UserDTO } from "../interface/user.dto";
import { create } from "zustand";
import { handleRequest } from "../lib/request";
import api from "../lib/axios";
import type { AxiosResponse } from "axios";

interface AuthState {
  user: UserDTO | null;
  loading: boolean;
  isAuthenticating: boolean;
  isAuthenticated: boolean;
  error: string | null;
}

interface AuthResponse<T = undefined> {
  success: boolean;
  message: string;
  data: T | null;
}

interface LoginPayload {
  email: string;
  password: string;
}

interface AuthActions {
  login: (payload: LoginPayload) => Promise<AuthResponse<UserDTO>>;
  authenticate: () => Promise<void>;
  logout: () => Promise<AuthResponse>;
  requestAccountRecovery: (
    secretKey: string,
  ) => Promise<AuthResponse<{ recoveryToken: string }>>;
  changePassword: (payload: {
    newPassword: string;
    token: string;
  }) => Promise<AuthResponse>;
  reset: () => void;
}

const signedOut: AuthState = {
  user: null,
  loading: false,
  error: null,
  isAuthenticating: false,
  isAuthenticated: false,
};

// Runs a request with a toast and returns one consistent result shape
const send = async <T = undefined>(
  request: () => Promise<AxiosResponse>,
  successMessage: string,
  failureMessage: string,
): Promise<AuthResponse<T>> => {
  let result: AuthResponse<T> = {
    success: false,
    message: failureMessage,
    data: null,
  };

  await handleRequest({
    request,
    onSuccess: (body) => {
      result = {
        success: true,
        message: successMessage,
        data: (body.data ?? null) as T | null,
      };
    },
    onError: (error) => {
      result.message = error.response?.data?.message || failureMessage;
    },
    showToast: true,
  });

  return result;
};

export const useAuthStore = create<AuthState & AuthActions>((set, get) => ({
  ...signedOut,
  // True until the first check finishes, so guards don't redirect too early
  isAuthenticating: true,

  login: async (payload) => {
    set({ loading: true, error: null });
    const response = await send<UserDTO>(
      () => api.post("/auth/login", payload),
      "Login successful",
      "Login failed",
    );

    set(
      response.success
        ? {
            user: response.data,
            loading: false,
            isAuthenticating: false,
            isAuthenticated: true,
          }
        : { error: response.message, loading: false, isAuthenticating: false },
    );
    return response;
  },

  authenticate: async () => {
    // Spinner only when nobody is signed in yet, not on background checks
    set({ isAuthenticating: !get().isAuthenticated, error: null });
    await handleRequest({
      request: () => api.get("/auth/me"),
      onSuccess: (body) => {
        set({
          user: body.data as UserDTO,
          isAuthenticating: false,
          isAuthenticated: true,
        });
      },
      onError: (error) => {
        // Only 401 means signed out. A 503 or network error does not.
        if (error.response?.status === 401) {
          get().reset();
          return;
        }
        set({
          isAuthenticating: false,
          error: "Couldn't reach the server. Please try again.",
        });
      },
      showToast: false,
    });
  },

  logout: async () => {
    set({ loading: true });
    const response = await send(
      () => api.post("/auth/logout"),
      "Logout successful",
      "Logout failed on server, signed out on this screen only",
    );
    get().reset();
    return response;
  },

  requestAccountRecovery: async (secretKey) => {
    set({ loading: true, error: null });
    const response = await send<{ recoveryToken: string }>(
      () => api.post("/auth/request-recovery", { secretKey }),
      "Recovery request successful",
      "Recovery request failed",
    );
    set({ loading: false });
    return response;
  },

  changePassword: async ({ newPassword, token }) => {
    set({ loading: true, error: null });
    const response = await send(
      () =>
        api.post("/auth/change-password", {
          newPassword,
          recoveryToken: token,
        }),
      "Password changed successfully",
      "Failed to change password",
    );
    set({ loading: false });
    return response;
  },

  reset: () => set(signedOut),
}));