import wasmUrl from "./wasm/filter.wasm?url";
import createFilter from "./wasm/filter.js";

const flags: Record<string, string> = {
  blur: "--blur",
  grayscale: "--grayscale",
  reflect: "--reflect",
  sepia: "--sepia",
  redshift: "--redshift",
  greenshift: "--greenshift",
  blueshift: "--blueshift",
};

export async function runFilter(file: File, selected: string[]) {
  const ext = file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase();
  const inputName = `/input.${ext}`;
  const outputName = `/output.${ext}`;
  const args = selected.map((id) => flags[id]).concat(inputName, outputName);
  const notes: string[] = [];

  const filter = await createFilter({
    locateFile: () => wasmUrl,
    print: (line) => notes.push(line),
    printErr: (line) => notes.push(line),
  });

  filter.FS.writeFile(inputName, new Uint8Array(await file.arrayBuffer()));

  let code = 1;
  try {
    code = filter.callMain(args);
  } catch (error) {
    const detail = notes.filter(Boolean).join("\n");
    throw new Error(detail || (error instanceof Error ? error.message : "Filter failed."));
  }

  if (code !== 0) {
    throw new Error(notes.filter(Boolean).join("\n") || "Filter failed.");
  }

  const filtered = filter.FS.readFile(outputName);
  const bytes = new Uint8Array(filtered);
  const type = ext === "png" ? "image/png" : "image/bmp";
  return new Blob([bytes], { type });
}
