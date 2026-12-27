import { useCallback, useEffect, useRef } from "react";
import { useLocation } from "react-router";
import { useAuthStore } from "../store/auth.store";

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
    } finally {
      // Always reset, even if the effect was cleaned up meanwhile
      isCheckingRef.current = false;
    }
  }, [authenticate]);

  // Check on first load and on page changes
  useEffect(() => {
    checkSession();
  }, [pathname, checkSession]);

  // Separate effect, so navigating doesn't restart the 5-minute timer
  useEffect(() => {
    const interval = setInterval(checkSession, INTERVAL_MS);
    return () => clearInterval(interval);
  }, [checkSession]);

  return null;
};

export default SessionChecker;