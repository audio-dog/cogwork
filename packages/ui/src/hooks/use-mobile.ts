import { useSyncExternalStore } from "react";

const MOBILE_BREAKPOINT = 768;
const mobileQuery = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`;

const subscribe = (onChange: () => void) => {
  const mql = window.matchMedia(mobileQuery);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
};

const isMobileNow = () => window.matchMedia(mobileQuery).matches;

const isMobileOnServer = () => false;

export function useIsMobile() {
  return useSyncExternalStore(subscribe, isMobileNow, isMobileOnServer);
}
