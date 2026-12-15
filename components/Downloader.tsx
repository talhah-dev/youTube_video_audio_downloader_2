"use client";

import { useCallback, useId, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  Film,
  Loader2,
  Music,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  AudioFormat,
  extractVideoId,
  formatDuration,
  formatViews,
  VideoFormat,
  VideoInfoResponse,
} from "@/lib/youtube";

type TabKey = "video" | "audio";

export default function Downloader() {
  const [urlInput, setUrlInput] = useState("");
  const [activeTab, setActiveTab] = useState<TabKey>("video");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [videoInfo, setVideoInfo] = useState<VideoInfoResponse | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const videoTabRef = useRef<HTMLButtonElement>(null);
  const audioTabRef = useRef<HTMLButtonElement>(null);
  const inputId = useId();
  const videoTabId = useId();
  const audioTabId = useId();

  const fetchVideoInfo = useCallback(async (targetUrl: string) => {
    const trimmed = targetUrl.trim();
    if (!trimmed) {
      setError("Please paste a YouTube link first.");
      return;
    }

    const id = extractVideoId(trimmed);
    if (!id) {
      setError("That doesn't look like a valid YouTube video URL.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/video-info?url=${encodeURIComponent(trimmed)}`
      );
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Failed to fetch video details.");
        setVideoInfo(null);
        return;
      }

      setVideoInfo(data as VideoInfoResponse);
    } catch {
      setError("Network error. Please check your connection and try again.");
      setVideoInfo(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchVideoInfo(urlInput);
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrlInput(text);
        if (extractVideoId(text)) {
          fetchVideoInfo(text);
        }
      }
    } catch {
      setError("Clipboard access was denied. Please paste with Ctrl+V.");
    }
  };

  const handleInputChange = (value: string) => {
    setUrlInput(value);
    if (error) {
      setError(null);
    }
  };

  const handleInputPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text");
    if (pasted && extractVideoId(pasted)) {
      setTimeout(() => {
        fetchVideoInfo(pasted);
      }, 0);
    }
  };

  const handleClear = () => {
    setUrlInput("");
    setVideoInfo(null);
    setError(null);
  };

  const handleCopyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedUrl(link);
      setTimeout(() => {
        setCopiedUrl((current) => (current === link ? null : current));
      }, 2000);
    } catch {
      setError("Could not copy link to clipboard.");
    }
  };

  const triggerDownload = (url: string) => {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.setAttribute("download", "");
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const getMatchingAudio = (video: VideoFormat): AudioFormat | null => {
    if (!videoInfo || videoInfo.audios.length === 0) {
      return null;
    }
    const preferredExt = video.extension === "webm" ? "weba" : "m4a";
    return (
      videoInfo.audios.find((a) => a.extension === preferredExt) ||
      videoInfo.audios[0]
    );
  };

  const handleVideoDownload = (video: VideoFormat) => {
    triggerDownload(video.url);
    if (!video.hasAudio) {
      const matchingAudio = getMatchingAudio(video);
      if (matchingAudio) {
        triggerDownload(matchingAudio.url);
      }
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const nextTab: TabKey = activeTab === "video" ? "audio" : "video";
      setActiveTab(nextTab);
      if (nextTab === "video") {
        videoTabRef.current?.focus();
      } else {
        audioTabRef.current?.focus();
      }
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 py-10 sm:py-16 flex-1 flex flex-col">
      <header className="text-center mb-10">
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white mb-3">
          YouTube Downloader
        </h1>
        <p className="text-zinc-400 text-sm sm:text-base max-w-xl mx-auto">
          Paste any YouTube video or Shorts link below to inspect all available
          video qualities and audio tracks.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="mb-8">
        <label htmlFor={inputId} className="sr-only">
          YouTube Video URL
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <input
              id={inputId}
              type="text"
              value={urlInput}
              onChange={(e) => handleInputChange(e.target.value)}
              onPaste={handleInputPaste}
              placeholder="https://www.youtube.com/watch?v=..."
              autoComplete="off"
              className="w-full h-13 pl-4 pr-20 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm sm:text-base transition"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {urlInput ? (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Clear URL"
                  className="p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePasteFromClipboard}
                  aria-label="Paste from clipboard"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-300 bg-zinc-800 hover:bg-zinc-700 transition cursor-pointer"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Paste</span>
                </button>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            aria-label={loading ? "Loading video details" : "Get links"}
            className="h-13 w-full sm:w-14 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold inline-flex items-center justify-center transition shrink-0 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <ArrowRight className="w-5 h-5" />
            )}
          </button>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="mb-8 p-4 rounded-xl bg-rose-950/50 border border-rose-500/30 text-rose-200 flex items-start gap-3 text-sm"
        >
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {videoInfo && (
        <section className="rounded-2xl bg-zinc-900/80 border border-zinc-800 overflow-hidden shadow-2xl">
          <div className="p-5 sm:p-6 border-b border-zinc-800 flex flex-col sm:flex-row gap-5 items-start">
            <div className="relative w-full sm:w-56 aspect-video rounded-xl overflow-hidden bg-zinc-950 shrink-0 border border-zinc-800">
              <img
                src={videoInfo.thumbnail}
                alt={videoInfo.title}
                className="w-full h-full object-cover"
              />
              {videoInfo.lengthSeconds > 0 && (
                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white text-xs font-mono">
                  {formatDuration(videoInfo.lengthSeconds)}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg sm:text-xl font-semibold text-white leading-snug mb-2">
                {videoInfo.title}
              </h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-zinc-400">
                {videoInfo.channel && <span>{videoInfo.channel}</span>}
                {videoInfo.viewCount > 0 && (
                  <span>{formatViews(videoInfo.viewCount)}</span>
                )}
              </div>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Download format type"
            className="flex border-b border-zinc-800 bg-zinc-900/50 px-5 sm:px-6"
          >
            <button
              ref={videoTabRef}
              id={videoTabId}
              type="button"
              role="tab"
              aria-selected={activeTab === "video"}
              tabIndex={activeTab === "video" ? 0 : -1}
              onClick={() => setActiveTab("video")}
              onKeyDown={handleTabKeyDown}
              className={`relative py-3.5 px-4 text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition ${
                activeTab === "video"
                  ? "text-rose-400"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Film className="w-4 h-4" />
              <span>Video ({videoInfo.videos.length})</span>
              {activeTab === "video" && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-rose-500"
                />
              )}
            </button>

            <button
              ref={audioTabRef}
              id={audioTabId}
              type="button"
              role="tab"
              aria-selected={activeTab === "audio"}
              tabIndex={activeTab === "audio" ? 0 : -1}
              onClick={() => setActiveTab("audio")}
              onKeyDown={handleTabKeyDown}
              className={`relative py-3.5 px-4 text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition ${
                activeTab === "audio"
                  ? "text-rose-400"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Music className="w-4 h-4" />
              <span>Audio ({videoInfo.audios.length})</span>
              {activeTab === "audio" && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-rose-500"
                />
              )}
            </button>
          </div>

          <div
            role="tabpanel"
            aria-labelledby={videoTabId}
            hidden={activeTab !== "video"}
          >
            <div className="p-5 sm:p-6">
              {videoInfo.videos.length === 0 ? (
                <p className="text-sm text-zinc-400 text-center py-6">
                  No video streams were returned for this video.
                </p>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {videoInfo.videos.map((video, idx) => (
                      <div
                        key={`${video.quality}-${video.extension}-${idx}`}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80 hover:border-zinc-700 transition"
                      >
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="px-2.5 py-1 rounded-lg bg-zinc-800 text-white font-semibold text-xs sm:text-sm min-w-16 text-center">
                            {video.quality}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-zinc-800/70 text-zinc-300 text-xs uppercase font-mono">
                            {video.extension}
                          </span>
                          {video.sizeText && (
                            <span className="text-xs sm:text-sm text-zinc-400">
                              {video.sizeText}
                            </span>
                          )}
                          {video.hasAudio ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs">
                              <Volume2 className="w-3 h-3" />
                              <span>With Audio</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 text-xs">
                              <VolumeX className="w-3 h-3" />
                              <span>Video + Auto Audio</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-auto">
                          <button
                            type="button"
                            onClick={() => handleCopyLink(video.url)}
                            aria-label={`Copy ${video.quality} link`}
                            title="Copy link"
                            className="h-9 w-9 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 inline-flex items-center justify-center transition cursor-pointer"
                          >
                            {copiedUrl === video.url ? (
                              <Check className="w-4 h-4 text-emerald-400" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleVideoDownload(video)}
                            aria-label={`Download ${video.quality} video`}
                            title={
                              video.hasAudio
                                ? "Download video"
                                : "Download video and matching audio"
                            }
                            className="h-9 w-9 rounded-lg bg-rose-600 hover:bg-rose-500 text-white inline-flex items-center justify-center transition cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-xs text-zinc-500">
                    Adaptive streams also download the matching audio track
                    automatically (allow multiple downloads/popups if prompted
                    by your browser).
                  </p>
                </>
              )}
            </div>
          </div>

          <div
            role="tabpanel"
            aria-labelledby={audioTabId}
            hidden={activeTab !== "audio"}
          >
            <div className="p-5 sm:p-6">
              {videoInfo.audios.length === 0 ? (
                <p className="text-sm text-zinc-400 text-center py-6">
                  No audio streams were returned for this video.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {videoInfo.audios.map((audio, idx) => (
                    <div
                      key={`${audio.label}-${audio.sizeText}-${idx}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80 hover:border-zinc-700 transition"
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="px-2.5 py-1 rounded-lg bg-zinc-800 text-white font-semibold text-xs sm:text-sm">
                          {audio.label}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-zinc-800/70 text-zinc-300 text-xs uppercase font-mono">
                          {audio.extension}
                        </span>
                        {audio.sizeText && (
                          <span className="text-xs sm:text-sm text-zinc-400">
                            {audio.sizeText}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-auto">
                        <button
                          type="button"
                          onClick={() => handleCopyLink(audio.url)}
                          aria-label={`Copy ${audio.label} link`}
                          title="Copy link"
                          className="h-9 w-9 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 inline-flex items-center justify-center transition cursor-pointer"
                        >
                          {copiedUrl === audio.url ? (
                            <Check className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                        <a
                          href={audio.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          download
                          aria-label={`Download ${audio.label} audio`}
                          title="Download audio"
                          className="h-9 w-9 rounded-lg bg-rose-600 hover:bg-rose-500 text-white inline-flex items-center justify-center transition"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
