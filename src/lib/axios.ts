import axios from "axios";
import toast from "react-hot-toast";
import { useAuthStore } from "../store/auth.store";

const pendingRequests = new Set<AbortController>();

export const cancelPendingRequests = () => {
  for (const controller of pendingRequests) controller.abort();
  pendingRequests.clear();
};
const api = axios.create({
  // Production always goes through the Vercel rewrite, so cookies work
  baseURL: import.meta.env.PROD
    ? "/api/v1"
    : import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api/v1",
  headers: { "Content-Type": "application/json" },
  withCredentials: true,
});

const publicRoutes = [
  "/",
  "/privacy-policy",
  "/result-checker",
  "/auth/login",
  "/auth/register",
  "/auth/recover-password",
  "/auth/verify-otp",
  "/auth/reset-password",
];

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const message = error.response?.data?.message;

    if (status === 401) {
      useAuthStore.getState().reset();
      if (!publicRoutes.includes(window.location.pathname)) {
        window.location.href = "/auth/login";
      }
    }

    if (status === 403) {
      const text = message || "You don't have permission to do this.";
      // Same id as handleRequest, so the toast shows only once
      toast.error(text, { id: text });
    }

    return Promise.reject(error);
  },
);

export default api;