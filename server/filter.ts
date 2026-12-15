import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { IncomingMessage, ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const binary = fileURLToPath(new URL("../bin/filter", import.meta.url));

const flags: Record<string, string> = {
  blur: "--blur",
  grayscale: "--grayscale",
  reflect: "--reflect",
  sepia: "--sepia",
  redshift: "--redshift",
  greenshift: "--greenshift",
  blueshift: "--blueshift",
};

function runFilter(selected: string[], infile: string, outfile: string) {
  const args = selected.map((name) => flags[name]).concat(infile, outfile);
  return new Promise<void>((resolve, reject) => {
    execFile(
      binary,
      args,
      { maxBuffer: 16 * 1024 * 1024 },
      (error, stdout, stderr) => {
        const detail = `${stderr}${stdout}`.trim();
        if (error) {
          reject(new Error(detail || error.message));
          return;
        }
        resolve();
      },
    );
  });
}

async function applyFilters(image: Buffer, ext: string, selected: string[]) {
  const dir = await mkdtemp(path.join(tmpdir(), "filter-"));
  try {
    const input = path.join(dir, `input.${ext}`);
    const output = path.join(dir, `output.${ext}`);
    await writeFile(input, image);
    await runFilter(selected, input, output);
    const filtered = await readFile(output);
    if (filtered.length === 0) {
      throw new Error("The filter program returned an empty file.");
    }
    return filtered;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function readBody(req: IncomingMessage) {
  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > 8 * 1024 * 1024) {
        reject(new Error("Image must be 8MB or smaller."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function handleFilter(req: IncomingMessage, res: ServerResponse) {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    const ext = url.searchParams.get("ext");
    const selected = (url.searchParams.get("filters") ?? "")
      .split(",")
      .filter(Boolean);

    if (ext !== "bmp" && ext !== "png") {
      throw new Error("The filter program accepts BMP and PNG images.");
    }
    if (selected.length === 0 || selected.some((name) => !flags[name])) {
      throw new Error("Choose at least one filter.");
    }

    const image = await readBody(req);
    const filtered = await applyFilters(image, ext, selected);
    res.statusCode = 200;
    res.setHeader("Content-Type", ext === "png" ? "image/png" : "image/bmp");
    res.end(filtered);
  } catch (error) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end(error instanceof Error ? error.message : "Filter failed.");
  }
}

export function filterDemo(): Plugin {
  return {
    name: "filter-demo",
    configureServer(server) {
      server.middlewares.use("/api/filter", (req, res, next) => {
        if (req.method !== "POST") {
          next();
          return;
        }
        void handleFilter(req, res);
      });
    },
  };
}
