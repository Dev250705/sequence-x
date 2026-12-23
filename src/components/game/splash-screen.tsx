"use client";

import { useEffect } from "react";
import { useNavigation } from "@/store/navigation-store";
import { useUser } from "@/store/user-store";
import { BrandMark } from "./brand-mark";

export default function SplashScreen() {
  const { navigateTo } = useNavigation();
  const { isLoggedIn, isLoading } = useUser();

  useEffect(() => {
    if (isLoading) return;
    const timer = setTimeout(() => {
      navigateTo(isLoggedIn ? "home" : "guest-login");
    }, 900);
    return () => clearTimeout(timer);
  }, [navigateTo, isLoggedIn, isLoading]);

  return (
    <div className="fixed inset-0 z-50 felt-canvas flex flex-col items-center justify-center p-6 select-none animate-fade-in">
      <div className="flex flex-col items-center gap-4 text-center">
        <BrandMark size="lg" />
        <p className="text-sm text-[var(--ink-on-felt-muted)]">
          Calm, classic strategy on a clean tabletop.
        </p>
        <div className="w-6 h-6 mt-3 rounded-full border-2 border-white/20 border-t-[#E5BE5C] animate-spin" />
      </div>
    </div>
  );
}
