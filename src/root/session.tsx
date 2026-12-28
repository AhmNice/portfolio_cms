import { useCallback, useEffect, useRef } from "react";
import { useLocation } from "react-router";
import { useAuthStore } from "../store/auth.store";
import { handleLogoutStorage } from "../lib/crossTabSession";

const MIN_GAP_MS = 9_000;
const INTERVAL_MS = 5 * 60 * 1000;

const SessionChecker = () => {
  const { pathname } = useLocation();
  const authenticate = useAuthStore((s) => s.authenticate);
  const lastCheckRef = useRef(0);
  const isCheckingRef = useRef(false);

  const checkSession = useCallback(async () => {
    const now = Date.now();
    if (isCheckingRef.current || now - lastCheckRef.current < MIN_GAP_MS) {
      return;
    }

    isCheckingRef.current = true;
    lastCheckRef.current = now;
    try {
      await authenticate();
    } catch (error) {
      console.error("Error during session check:", error);
    } finally {
      isCheckingRef.current = false;
    }
  }, [authenticate]);

  // Check on first load and on page changes
  useEffect(() => {
    checkSession();
  }, [pathname, checkSession]);

  // Separate effect, so navigating doesn't restart the timer
  useEffect(() => {
    window.addEventListener("storage", handleLogoutStorage);
    const interval = setInterval(checkSession, INTERVAL_MS);

    return () => {
      clearInterval(interval);
      window.removeEventListener("storage", handleLogoutStorage);
    };
  }, [checkSession]);

  // Separate effect, so navigating doesn't restart the timer
  useEffect(() => {
    window.addEventListener("storage", handleLogoutStorage);
    window.addEventListener("focus", checkSession);
    const interval = setInterval(checkSession, INTERVAL_MS);

    return () => {
      clearInterval(interval);
      window.removeEventListener("storage", handleLogoutStorage);
      window.removeEventListener("focus", checkSession);
    };
  }, [checkSession]);

  return null;
};

export default SessionChecker;
