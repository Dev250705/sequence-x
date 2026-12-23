"use client";

import { Play } from "lucide-react";

interface PlayButtonProps {
  label: string;
  onClick?: () => void;
  variant?: "primary" | "secondary";
}

export default function PlayButton({
  label,
  onClick,
  variant = "primary",
}: PlayButtonProps) {
  const base =
    "w-full rounded-xl font-bold transition-all duration-200";

  const styles = {
    primary:
      "py-6 text-2xl bg-amber-500 hover:bg-amber-400 text-black",
    secondary:
      "py-4 bg-zinc-900 hover:bg-zinc-800 text-amber-400 border border-zinc-700",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`${base} ${styles[variant]}`}
    >
      {variant === "primary" && (
        <Play className="inline mr-2 h-5 w-5" />
      )}
      {label}
    </button>
  );
}