import { useSyncExternalStore } from "react";
import { hindi } from "./hi";
function listen(fn: () => void) {
  window.addEventListener("utsav-lang", fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener("utsav-lang", fn);
    window.removeEventListener("storage", fn);
  };
}
let fallback = false;
function read() {
  try {
    return localStorage.getItem("utsav-language") === "hi";
  } catch {
    return fallback;
  }
}
export function useHindi() {
  return useSyncExternalStore(listen, read, () => false);
}
export function useT() {
  const hi = useHindi();
  return (s: string) => (hi ? (hindi[s.trim().replace(/\s+/g, " ")] ?? s) : s);
}
export function Language() {
  const hi = useHindi();
  return (
    <button
      type="button"
      className="i-language"
      aria-label={hi ? "Switch to English" : "हिन्दी में देखें"}
      onClick={() => {
        fallback = !hi;
        try {
          localStorage.setItem("utsav-language", hi ? "en" : "hi");
        } catch {
          /* session only */
        }
        window.dispatchEvent(new Event("utsav-lang"));
      }}
    >
      {hi ? "English" : "हिन्दी"}
    </button>
  );
}
