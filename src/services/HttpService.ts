// src/services/HttpService.ts

import { lookup } from "node:dns/promises";
import ipaddr from "ipaddr.js";

export type HttpMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE";

export interface HttpRequestOptions {
  method: HttpMethod;
  url: string;
  headers?: Record<string, string>;
  query?: Record<string, string>;
  body?: unknown;
}

export interface HttpResponse {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  data: unknown;
}

export class HttpService {
  private readonly maxResponseBytes = 1024 * 1024;
  private readonly maxRequestBytes = 64 * 1024;
  private readonly maxRedirects = 3;

  constructor(
    private readonly allowedHosts: string[],
    private readonly timeoutMs = 15000
  ) {
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1) {
      throw new Error("Invalid HTTP timeout");
    }

    if (!allowedHosts.length) {
      throw new Error("HTTP allowedHosts must not be empty");
    }
  }

  async request(options: HttpRequestOptions): Promise<HttpResponse> {
    const {
      method,
      url: inputUrl,
      headers = {},
      query,
      body
    } = options;

    if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method)) {
      throw new Error("HTTP method not allowed");
    }

    if ((method === "GET" || method === "DELETE") && body !== undefined) {
      throw new Error(`${method} does not support request body`);
    }

    const url = this.buildUrl(inputUrl, query);

    this.validateHeaders(headers);

    let requestBody: string | undefined;

    if (body !== undefined) {
      requestBody = JSON.stringify(body);

      if (Buffer.byteLength(requestBody, "utf8") > this.maxRequestBytes) {
        throw new Error("Request body exceeds maximum size");
      }
    }

    const controller = new AbortController();

    const timer = setTimeout(
      () => controller.abort(),
      this.timeoutMs
    );

    try {
      let currentUrl = url;

      for (let redirect = 0; redirect <= this.maxRedirects; redirect++) {
        await this.validateUrl(currentUrl);

        //@ts-ignore
        const response = await fetch(currentUrl, {
          method,
          headers: {
            Accept: "application/json, text/plain, */*",
            ...(requestBody !== undefined
              ? { "Content-Type": "application/json" }
              : {}),
            ...headers
          },
          body: requestBody,
          redirect: "manual",
          signal: controller.signal
        });

        // Handle redirects manually and validate every destination.
        if ([301, 302, 303, 307, 308].includes(response.status)) {
          const location = response.headers.get("location");

          await response.body?.cancel();

          if (!location) {
            throw new Error("Invalid redirect response");
          }

          if (redirect === this.maxRedirects) {
            throw new Error("Maximum redirects exceeded");
          }

          const nextUrl = new URL(location, currentUrl);

          // Do not allow redirects to change the HTTP method.
          if (nextUrl.origin !== new URL(currentUrl).origin) {
            throw new Error("Cross-origin redirects are not allowed");
          }

          currentUrl = nextUrl.toString();
          continue;
        }

        const data = await this.readResponse(response);

        return {
          status: response.status,
          statusText: response.statusText,
          headers: this.safeResponseHeaders(response.headers),
          data
        };
      }

      throw new Error("Maximum redirects exceeded");
    } catch (error) {
      if (controller.signal.aborted) {
        throw new Error(`HTTP request timeout (${this.timeoutMs}ms)`);
      }

      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  private buildUrl(
    input: string,
    query?: Record<string, string>
  ): string {
    let url: URL;

    try {
      url = new URL(input);
    } catch {
      throw new Error("Invalid URL");
    }

    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error("Only HTTP and HTTPS are allowed");
    }

    if (url.username || url.password) {
      throw new Error("URL credentials are not allowed");
    }

    if (url.hash) {
      url.hash = "";
    }

    if (query) {
      for (const [key, value] of Object.entries(query)) {
        url.searchParams.set(key, value);
      }
    }

    return url.toString();
  }

  private async validateUrl(input: string): Promise<void> {
    const url = new URL(input);
    const hostname = url.hostname.toLowerCase().replace(/\.$/, "");

    // Exact domain matching. No arbitrary subdomains.
    const allowed = this.allowedHosts.some(
      host => host.toLowerCase().replace(/\.$/, "") === hostname
    );

    if (!allowed) {
      throw new Error(`Host is not allowed: ${hostname}`);
    }

    if (url.port && !["80", "443"].includes(url.port)) {
      throw new Error("URL port is not allowed");
    }

    // Reject IP literals entirely.
    if (ipaddr.isValid(hostname)) {
      throw new Error("IP addresses are not allowed");
    }

    // Resolve every address and reject private/reserved addresses.
    let addresses;

    try {
      addresses = await lookup(hostname, { all: true, verbatim: true });
    } catch {
      throw new Error("Unable to resolve destination hostname");
    }

    if (!addresses.length) {
      throw new Error("Destination hostname has no IP address");
    }

    for (const item of addresses) {
      const address = ipaddr.process(item.address);

      if (address.range() !== "unicast") {
        throw new Error("Private or reserved IP addresses are not allowed");
      }
    }
  }

  private validateHeaders(headers: Record<string, string>): void {
    const forbidden = new Set([
      "host",
      "connection",
      "content-length",
      "transfer-encoding",
      "proxy-authorization",
      "proxy-connection",
      "cookie",
      "set-cookie",
      "upgrade",
      "te",
      "trailer"
    ]);

    for (const [name, value] of Object.entries(headers)) {
      if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
        throw new Error(`Invalid HTTP header: ${name}`);
      }

      if (forbidden.has(name.toLowerCase())) {
        throw new Error(`HTTP header is not allowed: ${name}`);
      }

      if (/[\r\n]/.test(value)) {
        throw new Error(`Invalid HTTP header value: ${name}`);
      }
    }
  }

  private async readResponse(response: Response): Promise<unknown> {
    const contentLength = Number(
      response.headers.get("content-length") ?? 0
    );

    if (contentLength > this.maxResponseBytes) {
      await response.body?.cancel();
      throw new Error("Response exceeds maximum size");
    }

    if (!response.body) {
      return null;
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) break;
        if (!value) continue;

        total += value.byteLength;

        if (total > this.maxResponseBytes) {
          await reader.cancel();
          throw new Error("Response exceeds maximum size");
        }

        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    const buffer = Buffer.concat(chunks);
    const text = buffer.toString("utf8");

    const contentType = response.headers.get("content-type") ?? "";

    if (contentType.includes("application/json") ||
        contentType.includes("+json")) {
      try {
        return JSON.parse(text);
      } catch {
        throw new Error("Invalid JSON response");
      }
    }

    return text;
  }

  private safeResponseHeaders(
    headers: Headers
  ): Record<string, string> {
    const allowed = [
      "content-type",
      "cache-control",
      "date",
      "etag",
      "last-modified",
      "x-request-id"
    ];

    const result: Record<string, string> = {};

    for (const name of allowed) {
      const value = headers.get(name);

      if (value) {
        result[name] = value;
      }
    }

    return result;
  }
}