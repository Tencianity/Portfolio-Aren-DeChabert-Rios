import { useEffect, useState } from "react";
import "./App.css";

const filters = [
  {
    id: "blur",
    name: "Blur",
    flag: "--blur",
    detail:
      "Moves each pixel toward the average color of its neighbors, so edges soften.",
  },
  {
    id: "grayscale",
    name: "Grayscale",
    flag: "--grayscale",
    detail: "Collapses red, green, and blue into a single gray value.",
  },
  {
    id: "reflect",
    name: "Reflect",
    flag: "--reflect",
    detail: "Flips the image from left to right.",
  },
  {
    id: "sepia",
    name: "Sepia",
    flag: "--sepia",
    detail: "Recolors the image with a warm brown tone.",
  },
  {
    id: "redshift",
    name: "Red shift",
    flag: "--redshift",
    detail: "Pushes every pixel toward red.",
  },
  {
    id: "greenshift",
    name: "Green shift",
    flag: "--greenshift",
    detail: "Pushes every pixel toward green.",
  },
  {
    id: "blueshift",
    name: "Blue shift",
    flag: "--blueshift",
    detail: "Pushes every pixel toward blue.",
  },
];

function Filter() {
  const [file, setFile] = useState<File | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("Choose a BMP or PNG, then pick filters.");

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  useEffect(() => {
    if (!file || selected.length === 0) {
      setReady(false);
      setRunning(false);
      setPreview((current) => {
        if (current) URL.revokeObjectURL(current);
        return null;
      });
      setStatus(
        file
          ? "Select one or more filters. They run in the order you turn them on."
          : "Choose a BMP or PNG, then pick filters.",
      );
      return;
    }

    const ext = file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase();
    if (ext !== "bmp" && ext !== "png") {
      setStatus("This program reads BMP and PNG files.");
      setReady(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        setRunning(true);
        setReady(false);
        setStatus(
          `Running ${selected.map((id) => `--${id}`).join(", then ")}…`,
        );

        const response = await fetch(
          `/api/filter?ext=${ext}&filters=${selected.join(",")}`,
          { method: "POST", body: file },
        );
        if (cancelled) return;

        if (!response.ok) {
          setRunning(false);
          setStatus(await response.text());
          return;
        }

        const filtered = await response.blob();
        if (cancelled) return;

        const url = URL.createObjectURL(filtered);
        setPreview((current) => {
          if (current) URL.revokeObjectURL(current);
          return url;
        });
        setRunning(false);
        setReady(true);
        setStatus("Filtering finished. The image is ready to download.");
      })();
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [file, selected]);

  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function download() {
    if (!preview || !file) return;
    const ext = file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase();
    const link = document.createElement("a");
    link.href = preview;
    link.download = `filtered.${ext}`;
    link.click();
  }

  return (
    <main className="page">
      <h1>Filter</h1>
      <p>
        This project is a C command-line program that reads a BMP or PNG, applies
        a color or processing filter, and writes a new file of the same type.
        JPG support is still in progress. The source lives in{" "}
        <code>Downloads/Programming/C/filter</code>.
      </p>

      <h2>Features</h2>
      <ul className="feature-list">
        {filters.map((filter) => (
          <li key={filter.id}>
            <strong>{filter.name}</strong> <code>{filter.flag}</code>
            <span>{filter.detail}</span>
          </li>
        ))}
      </ul>

      <h2>Try it</h2>
      <p>
        Upload an image and turn on any filters. Each selected filter runs the
        copied <code>bin/filter</code> program once, in order, and the page
        waits until the last file comes back.
      </p>


      <div className="demo">
        <input
          type="file"
          accept=".bmp,.png,image/bmp,image/png"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
        <div className="filter-choices">
          {filters.map((filter) => {
            const order = selected.indexOf(filter.id);
            return (
              <button
                key={filter.id}
                type="button"
                className={order >= 0 ? "choice on" : "choice"}
                onClick={() => toggle(filter.id)}
              >
                {order >= 0 ? `${order + 1}. ` : ""}
                {filter.name}
              </button>
            );
          })}
        </div>
        <p className="status">{status}</p>
        <div className={running ? "preview loading" : "preview"}>
          {preview && <img src={preview} alt="Filtered result" />}
        </div>
        <button
          type="button"
          className={ready ? "download ready" : "download"}
          disabled={!ready}
          onClick={download}
        >
          Download filtered image
        </button>
      </div>
    </main>
  );
}

export default Filter;
