import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import type { OpenAIProvider } from "../providers/OpenAIProvider";

export type ImageSize = "1024x1024" | "1536x1024" | "1024x1536";

export interface GeneratedImageResult {
  imageId: string;
  filename: string;
  imageUrl: string;
  revisedPrompt?: string;
}

export class ImageGenerationService {
  private provider?: OpenAIProvider;
  private readonly imageDir: string;

  constructor(imageDir: string = "storage/images") {
    this.imageDir = path.resolve(imageDir);
  }

  setProvider(provider: OpenAIProvider): void {
    this.provider = provider;
  }

  async generate(
    prompt: string,
    size: ImageSize = "1024x1024"
  ): Promise<GeneratedImageResult> {
    if (!this.provider) {
      throw new Error("Provider is not set on ImageGenerationService");
    }

    const cleanPrompt = prompt.trim();
    if (!cleanPrompt) {
      throw new Error("Prompt is required");
    }

    await fs.mkdir(this.imageDir, { recursive: true });

    const { buffer, revisedPrompt } = await this.provider.generateImage(
      cleanPrompt,
      size
    );

    const imageId = crypto.randomUUID();
    const filename = `${imageId}.png`;
    await fs.writeFile(path.join(this.imageDir, filename), buffer);

    return {
      imageId,
      filename,
      imageUrl: `/images/${imageId}`,
      revisedPrompt,
    };
  }
}
