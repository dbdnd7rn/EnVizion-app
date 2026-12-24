import { createContext, useContext, useEffect } from "react";

/** Lets a signed-in page use the whole window on a computer instead of the phone-width column. */
export const WideStage = createContext<(wide: boolean) => void>(() => {});

export function useWideStage(wide: boolean) {
  const setWide = useContext(WideStage);
  useEffect(() => {
    setWide(wide);
    return () => setWide(false);
  }, [setWide, wide]);
}
