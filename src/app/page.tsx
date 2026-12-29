"use client";

import { useMemo, useRef, useState, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Radio,
  RefreshCw,
  Search,
  Tv,
  X,
} from "lucide-react";

import {
  CATEGORY_LABELS,
  channels,
  getCategories,
  type Channel,
  type ChannelCategory,
} from "@/data/channels";
import ChannelLogo from "@/components/ChannelLogo";

const VideoPlayer = dynamic(() => import("@/components/VideoPlayer"), {
  ssr: false,
  loading: () => (
    <div className="relative w-full aspect-video bg-[#090612] flex flex-col items-center justify-center">
      <div className="size-11 rounded-full border-2 border-fuchsia-500/30 border-t-fuchsia-400 animate-spin mb-3" />
      <p className="text-xs text-white/50 font-medium">Loading player...</p>
    </div>
  ),
});

type CategoryFilter = "all" | "favorites" | ChannelCategory;

function EqualizerBars() {
  return (
    <span className="inline-flex items-end gap-[2px] h-3.5" aria-hidden="true">
      <span className="w-[2.5px] h-full rounded-full bg-fuchsia-400 animate-eq-1" />
      <span className="w-[2.5px] h-full rounded-full bg-fuchsia-300 animate-eq-2" />
      <span className="w-[2.5px] h-full rounded-full bg-violet-400 animate-eq-3" />
    </span>
  );
}

export default function HomePage() {
  const playerSectionRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [currentChannel, setCurrentChannel] = useState<Channel>(channels[0]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>("all");
  const [reloadKey, setReloadKey] = useState(0);

  const categories = useMemo(() => getCategories(), []);

  // Hydrate saved channel & favorites from localStorage
  useEffect(() => {
    try {
      const savedChannelId = localStorage.getItem("current-channel");
      const savedFavorites = localStorage.getItem("favorite-channels");

      Promise.resolve().then(() => {
        if (savedChannelId) {
          const found = channels.find((c) => c.id === savedChannelId);
          if (found) setCurrentChannel(found);
        }
        if (savedFavorites) {
          const parsed: unknown = JSON.parse(savedFavorites);
          if (Array.isArray(parsed)) {
            setFavorites(parsed.filter((id): id is string => typeof id === "string"));
          }
        }
      });
    } catch {
      // Ignore storage access errors in private browsing modes
    }
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: channels.length,
      favorites: favorites.length,
    };
    for (const ch of channels) {
      counts[ch.category] = (counts[ch.category] || 0) + 1;
    }
    return counts;
  }, [favorites]);

  const filteredChannels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return channels.filter((channel) => {
      const matchesSearch =
        !q ||
        channel.name.toLowerCase().includes(q) ||
        CATEGORY_LABELS[channel.category].toLowerCase().includes(q);

      const matchesCategory =
        selectedCategory === "all" ||
        (selectedCategory === "favorites"
          ? favorites.includes(channel.id)
          : channel.category === selectedCategory);

      return matchesSearch && matchesCategory;
    });
  }, [search, selectedCategory, favorites]);

  const handleSelectChannel = useCallback((channel: Channel) => {
    setCurrentChannel(channel);
    try {
      localStorage.setItem("current-channel", channel.id);
    } catch {
      // Ignore storage write errors
    }
    // Smooth scroll back to player on smaller screens
    if (window.innerWidth < 1024) {
      playerSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, []);

  const toggleFavorite = useCallback((channelId: string) => {
    setFavorites((prev) => {
      const next = prev.includes(channelId)
        ? prev.filter((id) => id !== channelId)
        : [...prev, channelId];
      try {
        localStorage.setItem("favorite-channels", JSON.stringify(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, []);

  const handleStepChannel = useCallback(
    (direction: -1 | 1) => {
      const list = filteredChannels.length > 0 ? filteredChannels : channels;
      const idx = list.findIndex((c) => c.id === currentChannel.id);
      const nextIdx =
        idx === -1 ? 0 : (idx + direction + list.length) % list.length;
      handleSelectChannel(list[nextIdx]);
    },
    [filteredChannels, currentChannel.id, handleSelectChannel],
  );

  const handleReload = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  // Keyboard shortcuts for quick zapping (when not typing in an input)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.key === "[") {
        e.preventDefault();
        handleStepChannel(-1);
      } else if (e.key === "]") {
        e.preventDefault();
        handleStepChannel(1);
      } else if (e.key.toLowerCase() === "r" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleReload();
      } else if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleStepChannel, handleReload]);

  const clearFilters = () => {
    setSearch("");
    setSelectedCategory("all");
  };

  const getProxiedUrl = (url: string) =>
    url ? `/api/stream?url=${encodeURIComponent(url)}` : "";

  const isCurrentFav = favorites.includes(currentChannel.id);
  const hasActiveFilters = search !== "" || selectedCategory !== "all";

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Glass Top Navigation Bar */}
      <header className="sticky top-0 z-40 h-15 border-b border-white/10 bg-[#07040d]/75 backdrop-blur-xl">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 group focus:outline-none"
          >
            <Image
              src="/image/title.svg"
              alt="NibeditaTV"
              width={140}
              height={36}
              className="h-7 sm:h-8 w-auto object-contain transition-transform duration-300 group-hover:scale-[1.03]"
              priority
            />
          </Link>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white/5 border border-white/10 px-3 py-1.5 text-xs text-white/70">
              <Radio className="size-3.5 text-fuchsia-400" />
              <span className="font-medium tabular-nums">
                {channels.length} Channels
              </span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-red-500/12 border border-red-500/25 px-3 py-1.5">
              <span className="relative flex size-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                <span className="relative inline-flex rounded-full size-2 bg-red-500" />
              </span>
              <span className="text-[11px] font-bold tracking-wider text-red-400">
                LIVE
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Responsive Cinema Layout */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-4 sm:px-6 sm:py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* Left Column: Video Player + Now Playing Info */}
          <section
            ref={playerSectionRef}
            className="lg:col-span-8 lg:sticky lg:top-21 scroll-mt-16"
          >
            {/* Ambient Glow Player Shell */}
            <div className="relative rounded-2xl sm:rounded-3xl p-[1px] bg-gradient-to-br from-fuchsia-500/35 via-white/10 to-violet-500/30 shadow-2xl shadow-black/60">
              <div className="overflow-hidden rounded-[calc(1rem-1px)] sm:rounded-[calc(1.5rem-1px)] bg-black">
                <VideoPlayer
                  url={getProxiedUrl(currentChannel.streamUrl)}
                  type="hls"
                  title={currentChannel.name}
                  reloadKey={reloadKey}
                  onRetry={handleReload}
                  onNextChannel={() => handleStepChannel(1)}
                />
              </div>
            </div>

            {/* Now Playing Control Card */}
            <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 sm:p-4 backdrop-blur-xl shadow-lg shadow-black/20">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                  <ChannelLogo
                    src={currentChannel.logo}
                    alt={currentChannel.name}
                    size="lg"
                    priority
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="inline-flex items-center rounded-md bg-fuchsia-500/15 border border-fuchsia-400/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-fuchsia-300">
                        {CATEGORY_LABELS[currentChannel.category]}
                      </span>
                      <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-white/50">
                        <EqualizerBars />
                        Now Playing
                      </span>
                    </div>
                    <h1 className="text-base sm:text-xl font-bold text-white truncate tracking-tight">
                      {currentChannel.name}
                    </h1>
                  </div>
                </div>

                {/* Quick Player Action Buttons */}
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => handleStepChannel(-1)}
                    title="Previous channel ([)"
                    aria-label="Previous channel"
                    className="inline-flex size-9 sm:size-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/80 hover:bg-white/12 hover:text-white transition active:scale-95 cursor-pointer"
                  >
                    <ChevronLeft className="size-4.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepChannel(1)}
                    title="Next channel (])"
                    aria-label="Next channel"
                    className="inline-flex size-9 sm:size-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/80 hover:bg-white/12 hover:text-white transition active:scale-95 cursor-pointer"
                  >
                    <ChevronRight className="size-4.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleReload}
                    title="Reload stream (R)"
                    aria-label="Reload stream"
                    className="inline-flex size-9 sm:size-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/80 hover:bg-white/12 hover:text-white transition active:scale-95 cursor-pointer"
                  >
                    <RefreshCw className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(currentChannel.id)}
                    title={
                      isCurrentFav
                        ? "Remove from favorites"
                        : "Add to favorites"
                    }
                    aria-label={
                      isCurrentFav
                        ? "Remove from favorites"
                        : "Add to favorites"
                    }
                    aria-pressed={isCurrentFav}
                    className={`inline-flex size-9 sm:size-10 items-center justify-center rounded-xl border transition active:scale-95 cursor-pointer ${
                      isCurrentFav
                        ? "border-rose-500/40 bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"
                        : "border-white/10 bg-white/5 text-white/70 hover:bg-white/12 hover:text-rose-300"
                    }`}
                  >
                    <Heart
                      className={`size-4 ${isCurrentFav ? "fill-rose-400" : ""}`}
                    />
                  </button>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-white/5 hidden sm:flex items-center justify-between text-[11px] text-white/40">
                <span>
                  Tip: Use{" "}
                  <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-white/65">
                    [
                  </kbd>{" "}
                  /{" "}
                  <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-white/65">
                    ]
                  </kbd>{" "}
                  to switch channels,{" "}
                  <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-white/65">
                    R
                  </kbd>{" "}
                  to reload,{" "}
                  <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-white/65">
                    /
                  </kbd>{" "}
                  to search.
                </span>
                <span className="tabular-nums">
                  Stream #{currentChannel.id}
                </span>
              </div>
            </div>
          </section>

          {/* Right Column: Search, Category Pills & Channel List */}
          <aside className="lg:col-span-4 flex flex-col rounded-2xl sm:rounded-3xl border border-white/10 bg-white/[0.035] backdrop-blur-xl shadow-xl shadow-black/25 overflow-hidden lg:max-h-[calc(100dvh-7rem)]">
            {/* Search & Filter Header */}
            <div className="p-3.5 sm:p-4 border-b border-white/8 space-y-3 bg-black/20">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-white/40 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search channels..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/[0.05] pl-10 pr-9 py-2.5 text-sm text-white placeholder:text-white/40 outline-none transition focus:border-fuchsia-400/60 focus:bg-white/[0.08] focus:ring-2 focus:ring-fuchsia-500/20"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/40 hover:text-white hover:bg-white/10 transition cursor-pointer"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              {/* Scrollable Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    selectedCategory === "all"
                      ? "bg-gradient-to-r from-fuchsia-600 to-violet-600 text-white shadow-md shadow-fuchsia-900/35"
                      : "bg-white/[0.05] text-white/65 border border-white/8 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  All
                  <span className="text-[10px] opacity-75 tabular-nums">
                    {categoryCounts.all}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedCategory("favorites")}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    selectedCategory === "favorites"
                      ? "bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-md shadow-rose-900/35"
                      : "bg-white/[0.05] text-white/65 border border-white/8 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Heart
                    className={`size-3 ${selectedCategory === "favorites" ? "fill-white" : ""}`}
                  />
                  Saved
                  <span className="text-[10px] opacity-75 tabular-nums">
                    {categoryCounts.favorites}
                  </span>
                </button>

                {categories.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "bg-gradient-to-r from-fuchsia-600 to-violet-600 text-white shadow-md shadow-fuchsia-900/35"
                          : "bg-white/[0.05] text-white/65 border border-white/8 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {CATEGORY_LABELS[cat]}
                      <span className="text-[10px] opacity-75 tabular-nums">
                        {categoryCounts[cat] || 0}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Channel Cards: Grid on Mobile/Tablet, Clean Vertical List on Desktop */}
            <div className="p-3 sm:p-3.5 overflow-y-auto custom-scrollbar flex-1">
              {filteredChannels.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 lg:gap-2">
                  {filteredChannels.map((channel) => {
                    const active = currentChannel.id === channel.id;
                    const fav = favorites.includes(channel.id);

                    return (
                      <div
                        key={channel.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectChannel(channel)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleSelectChannel(channel);
                          }
                        }}
                        className={`group relative flex flex-col lg:flex-row items-center gap-2.5 lg:gap-3 rounded-2xl border p-2.5 sm:p-3 text-center lg:text-left transition-all duration-200 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400 ${
                          active
                            ? "bg-gradient-to-r from-fuchsia-600/25 to-violet-600/20 border-fuchsia-400/50 shadow-lg shadow-fuchsia-950/40"
                            : "bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.08] hover:border-white/15"
                        }`}
                      >
                        <ChannelLogo
                          src={channel.logo}
                          alt={channel.name}
                          size="sm"
                          priority={active}
                        />

                        <div className="min-w-0 flex-1 w-full">
                          <p
                            className={`text-xs sm:text-sm font-semibold truncate transition-colors ${
                              active
                                ? "text-white"
                                : "text-white/85 group-hover:text-white"
                            }`}
                          >
                            {channel.name}
                          </p>
                          <p className="text-[10px] sm:text-[11px] font-medium text-white/45 uppercase tracking-wider mt-0.5">
                            {CATEGORY_LABELS[channel.category]}
                          </p>
                        </div>

                        <div className="absolute top-2 right-2 lg:static flex items-center gap-1.5 shrink-0">
                          {active && <EqualizerBars />}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(channel.id);
                            }}
                            aria-label={
                              fav
                                ? `Remove ${channel.name} from favorites`
                                : `Save ${channel.name} to favorites`
                            }
                            className={`rounded-lg p-1.5 transition cursor-pointer ${
                              fav
                                ? "text-rose-400 hover:bg-rose-500/15"
                                : "text-white/25 hover:text-white/70 hover:bg-white/10 lg:opacity-0 lg:group-hover:opacity-100"
                            }`}
                          >
                            <Heart
                              className={`size-3.5 ${fav ? "fill-rose-400" : ""}`}
                            />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02]">
                  <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-white/5 border border-white/10">
                    <Tv className="size-5 text-white/40" />
                  </div>
                  <p className="text-sm font-medium text-white/75 mb-1">
                    No channels found
                  </p>
                  <p className="text-xs text-white/45 mb-4">
                    {selectedCategory === "favorites"
                      ? "Tap the heart icon on any channel to save it here."
                      : "Try a different search term or category."}
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/30 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 px-4 py-1.5 text-xs font-semibold text-fuchsia-300 transition cursor-pointer"
                    >
                      <X className="size-3.5" />
                      Clear filters
                    </button>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="mt-8 border-t border-white/8 py-5 px-4 text-center text-xs text-white/40">
        Created by{" "}
        <Link
          className="font-semibold text-fuchsia-400 hover:text-fuchsia-300 transition"
          href="https://impranoybiswas.vercel.app"
          target="_blank"
          rel="noopener noreferrer"
        >
          Pranoy Biswas
        </Link>
      </footer>
    </div>
  );
}
