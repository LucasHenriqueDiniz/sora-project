import React, { createContext, useContext, useState } from "react";

interface DialogContextType {
  skipCurrentAnimation: () => void;
  registerSkipCallback: (id: string, callback: () => void) => void;
  unregisterSkipCallback: (id: string) => void;
}

const DialogContext = createContext<DialogContextType | null>(null);

export function DialogProvider({ children }: { children: React.ReactNode }) {
  const [skipCallbacks, setSkipCallbacks] = useState<Record<string, () => void>>({});

  const skipCurrentAnimation = () => {
    Object.values(skipCallbacks).forEach((callback) => callback());
  };

  const registerSkipCallback = (id: string, callback: () => void) => {
    setSkipCallbacks((prev) => ({ ...prev, [id]: callback }));
  };

  const unregisterSkipCallback = (id: string) => {
    setSkipCallbacks((prev) => {
      const { [id]: removed, ...rest } = prev;
      return rest;
    });
  };

  return <DialogContext.Provider value={{ skipCurrentAnimation, registerSkipCallback, unregisterSkipCallback }}>{children}</DialogContext.Provider>;
}

export const useDialog = () => {
  const context = useContext(DialogContext);
  if (!context) {
    throw new Error("useDialog must be used within a DialogProvider");
  }
  return context;
};
