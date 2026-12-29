"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import {
  MediaPlayer,
  MediaProvider,
  isHLSProvider,
  type MediaPlayerInstance,
  type MediaProviderAdapter,
  type MediaErrorDetail,
} from "@vidstack/react";
import {
  defaultLayoutIcons,
  DefaultVideoLayout,
} from "@vidstack/react/player/layouts/default";
import "@vidstack/react/player/styles/default/theme.css";
import "@vidstack/react/player/styles/default/layouts/video.css";
import {
  AlertCircle,
  Loader2,
  RefreshCw,
  SkipForward,
  WifiOff,
} from "lucide-react";

interface VideoPlayerProps {
  url: string;
  type: "youtube" | "hls" | "video" | null;
  title: string;
  reloadKey?: number;
  onRetry?: () => void;
  onNextChannel?: () => void;
}

type StreamState = "loading" | "buffering" | "playing" | "error";

export default function VideoPlayer({
  url,
  type,
  title,
  reloadKey = 0,
  onRetry,
  onNextChannel,
}: VideoPlayerProps) {
  const playerRef = useRef<MediaPlayerInstance>(null);
  const stallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [streamState, setStreamState] = useState<StreamState>("loading");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [internalKey, setInternalKey] = useState(0);

  const clearStallTimer = useCallback(() => {
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  // Reset state cleanly whenever the channel or reload counter changes
  useEffect(() => {
    clearStallTimer();
    const t = setTimeout(() => {
      setStreamState("loading");
      setErrorMessage("");
    }, 0);

    // If a stream sits in loading state for 22s with no frames, show retry UI
    stallTimerRef.current = setTimeout(() => {
      setStreamState((prev) => {
        if (prev === "loading") {
          setErrorMessage(
            "This stream is taking too long to respond. Try reloading or switching channels.",
          );
          return "error";
        }
        return prev;
      });
    }, 22_000);

    return () => {
      clearTimeout(t);
      clearStallTimer();
    };
  }, [url, reloadKey, internalKey, clearStallTimer]);

  const handleProviderChange = useCallback((provider: MediaProviderAdapter | null) => {
    if (isHLSProvider(provider)) {
      // Tuned for live IPTV HLS streams to minimize buffering & stalls
      provider.config = {
        enableWorker: true,
        lowLatencyMode: false,
        backBufferLength: 30,
        maxBufferLength: 20,
        maxMaxBufferLength: 40,
        maxBufferSize: 60 * 1000 * 1000,
        maxBufferHole: 0.5,
        startFragPrefetch: true,
        nudgeOffset: 0.2,
        nudgeMaxRetry: 5,
        liveSyncDurationCount: 3,
        liveMaxLatencyDurationCount: 6,
        liveDurationInfinity: true,
        manifestLoadingTimeOut: 15_000,
        manifestLoadingMaxRetry: 3,
        manifestLoadingRetryDelay: 1_000,
        levelLoadingTimeOut: 15_000,
        levelLoadingMaxRetry: 3,
        levelLoadingRetryDelay: 1_000,
        fragLoadingTimeOut: 20_000,
        fragLoadingMaxRetry: 4,
        fragLoadingRetryDelay: 800,
        xhrSetup: (xhr) => {
          xhr.withCredentials = false;
        },
      };
    }
  }, []);

  const handleCanPlay = useCallback(() => {
    clearStallTimer();
    setStreamState("playing");
    setErrorMessage("");
  }, [clearStallTimer]);

  const handlePlaying = useCallback(() => {
    clearStallTimer();
    setStreamState("playing");
    setErrorMessage("");
  }, [clearStallTimer]);

  const handleWaiting = useCallback(() => {
    setStreamState((prev) => (prev === "error" ? prev : "buffering"));
  }, []);

  const handleError = useCallback(
    (detail: MediaErrorDetail) => {
      clearStallTimer();
      setStreamState("error");
      setErrorMessage(
        detail?.message ||
          "Unable to load this live stream right now. It may be temporarily offline.",
      );
    },
    [clearStallTimer],
  );

  const handleManualRetry = useCallback(() => {
    setStreamState("loading");
    setErrorMessage("");
    setInternalKey((k) => k + 1);
    onRetry?.();
  }, [onRetry]);

  const buildSrc = (videoUrl: string, videoType: typeof type) => {
    if (!videoType || !videoUrl) return "";
    if (videoType === "hls") {
      return { src: videoUrl, type: "application/x-mpegurl" as const };
    }
    return videoUrl;
  };

  const playerKey = `${url}-${reloadKey}-${internalKey}`;

  return (
    <div className="relative w-full aspect-video bg-black overflow-hidden">
      <MediaPlayer
        key={playerKey}
        ref={playerRef}
        src={buildSrc(url, type)}
        autoPlay
        playsInline
        crossOrigin
        streamType="live"
        title={title}
        className="w-full h-full vds-video-player"
        onProviderChange={handleProviderChange}
        onCanPlay={handleCanPlay}
        onPlaying={handlePlaying}
        onWaiting={handleWaiting}
        onError={handleError}
      >
        <MediaProvider />
        <DefaultVideoLayout
          icons={defaultLayoutIcons}
          smallLayoutWhen={({ width }) => width < 600}
        />
      </MediaPlayer>

      {/* Initial Loading Overlay */}
      {streamState === "loading" && (
        <div
          className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#090612]/80 backdrop-blur-sm transition-opacity duration-300 pointer-events-none"
          aria-live="polite"
        >
          <div className="relative flex items-center justify-center mb-3">
            <span className="absolute size-14 rounded-full bg-fuchsia-500/20 animate-ping" />
            <div className="relative flex size-12 items-center justify-center rounded-full bg-white/10 border border-white/15 backdrop-blur-md">
              <Loader2 className="size-6 text-fuchsia-400 animate-spin" />
            </div>
          </div>
          <p className="text-sm font-semibold text-white/95 tracking-wide">
            Connecting to {title}
          </p>
          <p className="text-xs text-white/50 mt-1">
            Preparing live stream...
          </p>
        </div>
      )}

      {/* Mid-stream Buffering Badge */}
      {streamState === "buffering" && (
        <div
          className="absolute top-3 left-3 z-20 inline-flex items-center gap-2 rounded-full bg-black/70 border border-white/15 px-3 py-1.5 backdrop-blur-md shadow-lg pointer-events-none"
          aria-live="polite"
        >
          <Loader2 className="size-3.5 text-fuchsia-400 animate-spin" />
          <span className="text-xs font-medium text-white/90">
            Buffering...
          </span>
        </div>
      )}

      {/* Error / Offline Overlay */}
      {streamState === "error" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#090612]/92 backdrop-blur-md px-6 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-red-500/15 border border-red-500/25 mb-4">
            {errorMessage.toLowerCase().includes("timed out") ? (
              <WifiOff className="size-7 text-red-400" />
            ) : (
              <AlertCircle className="size-7 text-red-400" />
            )}
          </div>
          <h3 className="text-base font-semibold text-white mb-1">
            Stream Unavailable
          </h3>
          <p className="text-xs sm:text-sm text-white/60 max-w-sm leading-relaxed mb-5">
            {errorMessage}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleManualRetry}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-fuchsia-600 to-violet-600 hover:from-fuchsia-500 hover:to-violet-500 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-fuchsia-900/30 transition active:scale-95 cursor-pointer"
            >
              <RefreshCw className="size-4" />
              Retry Stream
            </button>
            {onNextChannel && (
              <button
                type="button"
                onClick={onNextChannel}
                className="inline-flex items-center gap-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 px-4 py-2 text-xs sm:text-sm font-medium text-white/90 transition active:scale-95 cursor-pointer"
              >
                <SkipForward className="size-4" />
                Next Channel
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
