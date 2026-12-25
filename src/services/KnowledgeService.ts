import { promises as fs } from "node:fs";
import path from "node:path";

export class KnowledgeService {
  private readonly directory: string;
  constructor(directory: string) { this.directory = path.resolve(directory); }

  async list(): Promise<string[]> {
    await fs.mkdir(this.directory, { recursive: true });
    return (await fs.readdir(this.directory, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".txt"))
      .map((entry) => entry.name).sort();
  }

  private resolve(filename: string): string {
    if (path.basename(filename) !== filename || !filename.toLowerCase().endsWith(".txt")) {
      throw new Error("Invalid knowledge filename");
    }
    const resolved = path.resolve(this.directory, filename);
    if (!resolved.startsWith(`${this.directory}${path.sep}`)) throw new Error("Path is outside KM directory");
    return resolved;
  }

  async read(filename: string): Promise<{ filename: string; content: string }> {
    const fullPath = this.resolve(filename);
    const content = await fs.readFile(fullPath, "utf8");
    return { filename, content };
  }

  async search(query: string): Promise<Array<{ filename: string; snippet: string; score: number }>> {
    const terms = [...new Set(query.toLowerCase().split(/[^a-z0-9ก-๙_]+/u).filter((x) => x.length > 1))];
    if (!terms.length) return [];
    const results: Array<{ filename: string; snippet: string; score: number }> = [];
    for (const filename of await this.list()) {
      const { content } = await this.read(filename);
      const lines = content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i] ?? "";
        const normalized = line.toLowerCase();
        const score = terms.reduce((n, term) => n + (normalized.includes(term) ? 1 : 0), 0);
        if (score > 0) results.push({ filename, snippet: lines.slice(Math.max(0, i - 1), Math.min(lines.length, i + 2)).join("\n").slice(0, 1200), score });
      }
    }
    return results.sort((a, b) => b.score - a.score).slice(0, 10);
  }
}
