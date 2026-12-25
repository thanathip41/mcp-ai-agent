import sharp from "sharp";
import fs from "fs";
import os from "os";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import ffmpegPath from "ffmpeg-static";

const execFileAsync = promisify(execFile);

export type MediaType = "image" | "video";

export interface MediaTokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  reasoningTokens: number;
  cachedTokens: number;
}

export interface MediaFrame {
  timestampSec?: number;
  buffer: Buffer;
}

export interface MediaVisionProvider {
  analyzeMedia(
    mediaType: MediaType,
    frames: MediaFrame[],
    question?: string
  ): Promise<{ analysis: string; usage: MediaTokenUsage }>;
}

export interface AnalyzeMediaOptions {
  question?: string;
  maxFrames?: number;
}

export interface MediaAnalysisResult {
  mediaType: MediaType;
  framesAnalyzed: number;
  durationSec?: number;
  analysis: string;
  usage: MediaTokenUsage;
}

export interface MediaAnalysisServiceOptions {
  maxImageFileSize?: number;
  maxVideoFileSize?: number;
  maxImagePixels?: number;
  defaultMaxFrames?: number;
  provider?: MediaVisionProvider;
}

export class MediaAnalysisService {
  private provider?: MediaVisionProvider;
  private readonly maxImageFileSize: number;
  private readonly maxVideoFileSize: number;
  private readonly maxImagePixels: number;
  private readonly defaultMaxFrames: number;

  constructor(options: MediaAnalysisServiceOptions = {}) {
    this.maxImageFileSize = options.maxImageFileSize ?? 15 * 1024 * 1024;
    this.maxVideoFileSize = options.maxVideoFileSize ?? 150 * 1024 * 1024;
    this.maxImagePixels = options.maxImagePixels ?? 40_000_000;
    this.defaultMaxFrames = options.defaultMaxFrames ?? 8;
    this.provider = options.provider!;
  }

  setProvider(provider: MediaVisionProvider): void {
    this.provider = provider;
  }

  async analyze(
    filePath: string,
    options: AnalyzeMediaOptions = {}
  ): Promise<MediaAnalysisResult> {
    if (!this.provider) {
      throw new Error("MediaAnalysisService provider is not configured");
    }

    const stat = await fs.promises.stat(filePath);
    if (!stat.isFile() || stat.size === 0) {
      throw new Error("Invalid or empty media file");
    }

    const mediaType = await this.detectMediaType(filePath);

    if (mediaType === "video") {
      if (stat.size > this.maxVideoFileSize) {
        throw new Error(
          `Video exceeds maximum size of ${this.maxVideoFileSize} bytes`
        );
      }

      const maxFrames = Math.min(
        Math.max(options.maxFrames ?? this.defaultMaxFrames, 1),
        16
      );

      return this.analyzeVideo(filePath, maxFrames, options.question);
    }

    if (stat.size > this.maxImageFileSize) {
      throw new Error(
        `Image exceeds maximum size of ${this.maxImageFileSize} bytes`
      );
    }

    return this.analyzeImage(filePath, options.question);
  }

  private async detectMediaType(filePath: string): Promise<MediaType> {
    const handle = await fs.promises.open(filePath, "r");
    const header = Buffer.alloc(16);
    try {
      await handle.read(header, 0, 16, 0);
    } finally {
      await handle.close();
    }

    if (header.subarray(4, 8).toString("ascii") === "ftyp") {
      return "video";
    }

    if (
      header[0] === 0x1a &&
      header[1] === 0x45 &&
      header[2] === 0xdf &&
      header[3] === 0xa3
    ) {
      return "video";
    }

    if (
      header.subarray(0, 4).toString("ascii") === "RIFF" &&
      header.subarray(8, 12).toString("ascii") === "AVI "
    ) {
      return "video";
    }

    const ext = path.extname(filePath).toLowerCase();
    if ([".mp4", ".mov", ".mkv", ".avi", ".webm"].includes(ext)) {
      return "video";
    }

    return "image";
  }

  private async analyzeImage(
    filePath: string,
    question?: string
  ): Promise<MediaAnalysisResult> {
    const rawBuffer = await fs.promises.readFile(filePath);
    const metadata = await sharp(rawBuffer, {
      limitInputPixels: this.maxImagePixels,
      failOn: "error",
    }).metadata();

    const supportedFormats = ["jpeg", "png", "webp", "tiff", "gif", "avif"];
    if (!metadata.format || !supportedFormats.includes(metadata.format)) {
      throw new Error("Unsupported image format");
    }

    const prepared = await sharp(rawBuffer, {
      limitInputPixels: this.maxImagePixels,
    })
      .rotate()
      .resize({ width: 1024, withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer();

    const { analysis, usage } = await this.provider!.analyzeMedia(
      "image",
      [{ buffer: prepared }],
      question
    );

    return {
      mediaType: "image",
      framesAnalyzed: 1,
      analysis,
      usage,
    };
  }

  private async getVideoDurationSec(filePath: string): Promise<number | null> {
    if (!ffmpegPath) return null;

    try {
      await execFileAsync(ffmpegPath, ["-i", filePath]);
    } catch (err: unknown) {
      const stderr =
        typeof err === "object" && err !== null && "stderr" in err
          ? String((err as { stderr?: unknown }).stderr ?? "")
          : "";
      const match = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
      if (match) {
        return (
          Number(match[1]) * 3600 +
          Number(match[2]) * 60 +
          Number(match[3])
        );
      }
    }

    return null;
  }

  private async analyzeVideo(
    filePath: string,
    maxFrames: number,
    question?: string
  ): Promise<MediaAnalysisResult> {
    if (!ffmpegPath) {
      throw new Error("FFmpeg binary not found. Please install ffmpeg-static.");
    }

    const tempDir = await fs.promises.mkdtemp(
      path.join(os.tmpdir(), "media-video-")
    );

    try {
      const durationSec = await this.getVideoDurationSec(filePath);
      const effectiveFps =
        durationSec && durationSec > 0
          ? Math.min(0.5, maxFrames / durationSec)
          : 0.5;

      const outputPattern = path.join(tempDir, "frame-%04d.jpg");

      await execFileAsync(ffmpegPath, [
        "-i",
        filePath,
        "-vf",
        `fps=${effectiveFps},scale=768:-2`,
        "-frames:v",
        String(maxFrames),
        "-q:v",
        "4",
        outputPattern,
      ]);

      const frameFiles = (await fs.promises.readdir(tempDir))
        .filter((f) => f.endsWith(".jpg"))
        .sort();

      if (frameFiles.length === 0) {
        throw new Error("Unable to extract frames from video");
      }

      const frames: MediaFrame[] = [];
      for (let i = 0; i < frameFiles.length; i++) {
        const file = frameFiles[i];
        if (!file) continue;

        const buffer = await fs.promises.readFile(path.join(tempDir, file));
        frames.push({
          timestampSec: Math.round(i / effectiveFps),
          buffer,
        });
      }

      const { analysis, usage } = await this.provider!.analyzeMedia(
        "video",
        frames,
        question
      );

      return {
        mediaType: "video",
        framesAnalyzed: frames.length,
        ...(durationSec !== null && { durationSec: Math.round(durationSec) }),
        analysis,
        usage,
      };
    } finally {
      await fs.promises.rm(tempDir, { recursive: true, force: true });
    }
  }
}
