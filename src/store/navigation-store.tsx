"use client";

import React, { createContext, useContext, useState, useCallback } from "react";

export type GameScreen = "splash" | "guest-login" | "home" | "game-mode" | "ai-difficulty" | "game-board" | "profile" | "pass-and-play-setup" | "matchmaking" | "tournament";

interface NavigationContextType {
  currentScreen: GameScreen;
  navigateTo: (screen: GameScreen) => void;
  goBack: () => void;
}

const NavigationContext = createContext<NavigationContextType | null>(null);

export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const [history, setHistory] = useState<GameScreen[]>(["splash"]);
  const currentScreen = history[history.length - 1];

  const navigateTo = useCallback((screen: GameScreen) => {
    setHistory((prev) => [...prev, screen]);
  }, []);

  const goBack = useCallback(() => {
    setHistory((prev) => {
      if (prev.length <= 1) return prev;
      return prev.slice(0, -1);
    });
  }, []);

  return (
    <NavigationContext.Provider value={{ currentScreen, navigateTo, goBack }}>
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error("useNavigation must be used within a NavigationProvider");
  }
  return context;
}
