"use client";

import PlayButton from "./play-button";

interface MenuItem {
  id: string;
  label: string;
}

interface GameMenuProps {
  items: MenuItem[];
  onItemClick?: (id: string) => void;
}

export default function GameMenu({ items, onItemClick }: GameMenuProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
      {items.map((item) => (
        <PlayButton
          key={item.id}
          label={item.label}
          variant="secondary"
          onClick={() => onItemClick?.(item.id)}
        />
      ))}
    </div>
  );
}