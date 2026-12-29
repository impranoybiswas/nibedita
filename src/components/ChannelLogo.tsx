"use client";

import { useState } from "react";
import Image from "next/image";

interface ChannelLogoProps {
  src: string;
  alt: string;
  size?: "sm" | "md" | "lg";
  priority?: boolean;
}

export default function ChannelLogo({
  src,
  alt,
  size = "md",
  priority = false,
}: ChannelLogoProps) {
  const [failed, setFailed] = useState(false);

  const initials = alt
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");

  const sizeClasses =
    size === "sm"
      ? "size-10 rounded-xl p-1.5 text-xs"
      : size === "lg"
        ? "size-14 sm:size-16 rounded-2xl p-2 text-base"
        : "size-12 sm:size-14 rounded-xl p-2 text-sm";

  if (failed || !src) {
    return (
      <div
        className={`${sizeClasses} shrink-0 flex items-center justify-center bg-gradient-to-br from-fuchsia-600/80 to-violet-700/80 text-white font-bold tracking-wider shadow-inner border border-white/10 select-none`}
        aria-hidden="true"
      >
        {initials || "TV"}
      </div>
    );
  }

  return (
    <div
      className={`${sizeClasses} relative shrink-0 bg-white overflow-hidden flex items-center justify-center shadow-md shadow-black/20`}
    >
      <Image
        src={src}
        alt={alt}
        fill
        sizes={size === "sm" ? "40px" : size === "lg" ? "64px" : "56px"}
        className="object-contain p-1.5"
        priority={priority}
        unoptimized
        onError={() => setFailed(true)}
      />
    </div>
  );
}
