"use client";

import { User, Users, ShoppingBag, Settings, LucideIcon } from "lucide-react";

interface BottomMenuItem {
  id: string;
  label: string;
  icon: LucideIcon;
}

interface BottomMenuProps {
  onItemClick?: (id: string) => void;
}

const MENU_ITEMS: BottomMenuItem[] = [
  { id: "profile", label: "Profile", icon: User },
  { id: "friends", label: "Friends", icon: Users },
  { id: "shop", label: "Shop", icon: ShoppingBag },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function BottomMenu({ onItemClick }: BottomMenuProps) {
  return (
    <nav className="grid grid-cols-4 gap-2 w-full max-w-md border-t border-zinc-800 pt-4">
      {MENU_ITEMS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => onItemClick?.(id)}
          className="flex flex-col items-center gap-2 p-2 text-zinc-400 hover:text-amber-500 transition-colors group"
        >
          <Icon className="w-6 h-6" />
          <span className="text-[10px] uppercase tracking-widest font-medium">
            {label}
          </span>
        </button>
      ))}
    </nav>
  );
}