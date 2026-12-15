import { NextRequest, NextResponse } from "next/server";
import { AudioFormat, extractVideoId, VideoFormat } from "@/lib/youtube";

interface RapidApiThumbnail {
  url: string;
  width?: number;
  height?: number;
}

interface RapidApiVideoItem {
  url: string;
  quality?: string;
  extension?: string;
  sizeText?: string;
  size?: number;
  hasAudio?: boolean;
  mimeType?: string;
  width?: number;
  height?: number;
}

interface RapidApiAudioItem {
  url: string;
  extension?: string;
  sizeText?: string;
  size?: number;
  mimeType?: string;
  isDrc?: boolean;
}

interface RapidApiResponse {
  status?: boolean;
  errorId?: string;
  message?: string;
  id?: string;
  title?: string;
  lengthSeconds?: number;
  viewCount?: number;
  channel?: {
    name?: string;
  };
  thumbnails?: RapidApiThumbnail[];
  videos?: {
    items?: RapidApiVideoItem[];
  };
  audios?: {
    items?: RapidApiAudioItem[];
  };
}

function getAudioLabel(item: RapidApiAudioItem): string {
  const mime = (item.mimeType || "").toLowerCase();
  const ext = (item.extension || "audio").toUpperCase();
  if (mime.includes("opus")) {
    return `${ext} (Opus)`;
  }
  if (mime.includes("mp4a.40.2")) {
    return `${ext} (AAC High)`;
  }
  if (mime.includes("mp4a.40.5")) {
    return `${ext} (AAC Standard)`;
  }
  return ext;
}

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url") || "";
  const videoId = extractVideoId(rawUrl);

  if (!videoId) {
    return NextResponse.json(
      { error: "Please enter a valid YouTube video URL or video ID." },
      { status: 400 }
    );
  }

  const apiKey = process.env.RAPIDAPI_KEY;
  const apiHost = process.env.RAPIDAPI_HOST || "youtube-media-downloader.p.rapidapi.com";

  if (!apiKey) {
    return NextResponse.json(
      { error: "Server is missing RAPIDAPI_KEY environment variable." },
      { status: 500 }
    );
  }

  const endpoint = new URL(`https://${apiHost}/v2/video/details`);
  endpoint.searchParams.set("videoId", videoId);
  endpoint.searchParams.set("urlAccess", "normal");
  endpoint.searchParams.set("videos", "auto");
  endpoint.searchParams.set("audios", "auto");

  try {
    const response = await fetch(endpoint.toString(), {
      method: "GET",
      headers: {
        "x-rapidapi-key": apiKey,
        "x-rapidapi-host": apiHost,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      const errorText = await response.text();
      return NextResponse.json(
        {
          error:
            response.status === 429
              ? "Monthly API quota reached or rate limited. Please try again later."
              : `Failed to fetch video details (status ${response.status}).`,
          details: errorText.slice(0, 200),
        },
        { status: response.status }
      );
    }

    const data: RapidApiResponse = await response.json();

    if (data.errorId && data.errorId !== "Success") {
      return NextResponse.json(
        { error: data.message || "Could not retrieve this YouTube video." },
        { status: 404 }
      );
    }

    const rawVideos = data.videos?.items || [];
    const videos: VideoFormat[] = rawVideos
      .filter((item) => Boolean(item.url))
      .map((item) => ({
        url: item.url,
        quality: item.quality || "Unknown",
        extension: (item.extension || "mp4").toLowerCase(),
        sizeText: item.sizeText || "",
        size: item.size || 0,
        hasAudio: Boolean(item.hasAudio),
        mimeType: item.mimeType || "",
        width: item.width,
        height: item.height,
      }))
      .sort((a, b) => {
        if (a.hasAudio !== b.hasAudio) {
          return a.hasAudio ? -1 : 1;
        }
        const heightDiff = (b.height || 0) - (a.height || 0);
        if (heightDiff !== 0) {
          return heightDiff;
        }
        if (a.extension === "mp4" && b.extension !== "mp4") return -1;
        if (b.extension === "mp4" && a.extension !== "mp4") return 1;
        return 0;
      });

    const rawAudios = data.audios?.items || [];
    const nonDubbed = rawAudios.filter((item) => item.url && !item.url.includes("dubbed"));
    const audioPool = nonDubbed.length > 0 ? nonDubbed : rawAudios.filter((item) => Boolean(item.url));

    const seenAudioKeys = new Set<string>();
    const audios: AudioFormat[] = [];

    for (const item of audioPool) {
      if (item.isDrc) continue;
      const ext = (item.extension || "m4a").toLowerCase();
      const sizeText = item.sizeText || "";
      const label = getAudioLabel(item);
      const dedupeKey = `${ext}-${sizeText}-${label}`;
      if (seenAudioKeys.has(dedupeKey)) continue;
      seenAudioKeys.add(dedupeKey);

      audios.push({
        url: item.url,
        extension: ext,
        sizeText,
        size: item.size || 0,
        mimeType: item.mimeType || "",
        label,
      });
    }

    audios.sort((a, b) => b.size - a.size);

    const thumbnails = data.thumbnails || [];
    const bestThumbnail =
      thumbnails[thumbnails.length - 1]?.url ||
      `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

    return NextResponse.json({
      id: data.id || videoId,
      title: data.title || "YouTube Video",
      channel: data.channel?.name || "",
      lengthSeconds: data.lengthSeconds || 0,
      viewCount: data.viewCount || 0,
      thumbnail: bestThumbnail,
      videos,
      audios,
    });
  } catch {
    return NextResponse.json(
      { error: "Network error while contacting the YouTube downloader API." },
      { status: 502 }
    );
  }
}
