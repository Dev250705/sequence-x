"use client";

export function BrandMark({
  size = "md",
  compactOnMobile = false,
}: {
  size?: "sm" | "md" | "lg";
  compactOnMobile?: boolean;
}) {
  const chipSize =
    size === "lg" ? "w-5 h-5" : size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4";
  const textSize =
    size === "lg" ? "text-3xl tracking-tight" : size === "sm" ? "text-sm" : "text-base";

  return (
    <span className="inline-flex items-center gap-2 select-none">
      <span className="inline-flex items-center -space-x-1.5 shrink-0" aria-hidden="true">
        <span
          className={`${chipSize} rounded-full bg-[#1D5FD6] ring-1 ring-white/80 shadow-sm`}
        />
        <span
          className={`${chipSize} rounded-full bg-[#14965A] ring-1 ring-white/80 shadow-sm`}
        />
        <span
          className={`${chipSize} rounded-full bg-[#D63838] ring-1 ring-white/80 shadow-sm`}
        />
      </span>
      <span
        className={`${textSize} font-bold tracking-tight text-[#F4F6F3] ${
          compactOnMobile ? "hidden sm:inline" : ""
        }`}
      >
        SequenceX
      </span>
    </span>
  );
}
