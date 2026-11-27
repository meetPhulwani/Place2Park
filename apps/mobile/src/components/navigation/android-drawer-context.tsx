import { createContext, useContext } from "react";

export type AndroidDrawerControls = {
  open: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
};

export const AndroidDrawerContext = createContext<AndroidDrawerControls | null>(null);

export function useAndroidDrawer() {
  return useContext(AndroidDrawerContext);
}
