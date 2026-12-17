import { useEffect, useRef, useState } from "react";
import "./App.css";
import {
  HEIGHT,
  INITIAL_VIEW,
  PREVIEW_HEIGHT,
  PREVIEW_WIDTH,
  WIDTH,
  createJob,
  traceRows,
  writePixels,
  type View,
} from "./trace.ts";

function Raytracer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<View>(INITIAL_VIEW);
  const [turning, setTurning] = useState(false);
  const [samples, setSamples] = useState(0);
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(
    null,
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = turning ? PREVIEW_WIDTH : WIDTH;
    const height = turning ? PREVIEW_HEIGHT : HEIGHT;
    const job = createJob(view, width, height);
    const image = ctx.createImageData(width, height);
    const plate = document.createElement("canvas");
    plate.width = width;
    plate.height = height;
    const plateCtx = plate.getContext("2d");
    if (!plateCtx) return;

    let frame = 0;
    let alive = true;

    const paint = () => {
      writePixels(job, image.data);
      plateCtx.putImageData(image, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(plate, 0, 0, canvas.width, canvas.height);
    };

    // While the pointer is down, one coarse pass is enough to follow the drag.
    // The fine pass starts again when the pointer goes up.
    if (turning) {
      traceRows(job, height);
      paint();
      return () => {
        alive = false;
      };
    }

    const loop = () => {
      if (!alive) return;
      const finished = traceRows(job, 30);
      paint();
      if (finished) setSamples(job.samples);
      frame = requestAnimationFrame(loop);
    };
    loop();

    return () => {
      alive = false;
      cancelAnimationFrame(frame);
    };
  }, [view, turning]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const scale = event.deltaY > 0 ? 1.08 : 0.92;
      setSamples(0);
      setView((current) => ({
        ...current,
        distance: Math.min(9, Math.max(2.4, current.distance * scale)),
      }));
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, []);

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      yaw: view.yaw,
      pitch: view.pitch,
    };
    setTurning(true);
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const start = drag.current;
    if (!start) return;
    setView((current) => ({
      yaw: start.yaw + (event.clientX - start.x) * 0.007,
      pitch: Math.min(
        1.15,
        Math.max(-0.2, start.pitch - (event.clientY - start.y) * 0.005),
      ),
      distance: current.distance,
    }));
  }

  function onPointerUp() {
    drag.current = null;
    setTurning(false);
    setSamples(0);
  }

  const status = turning
    ? "Turning the view."
    : samples === 0
      ? "Tracing the first pass."
      : samples < 6
        ? `Averaging the soft shadows. Sample ${samples}.`
        : `Shadows have settled after ${samples} samples.`;

  return (
    <main className="page">
      <h1>Ray tracer</h1>
      <p>
        A partner and I wrote this in C for Appalhack 2026. The program opens an
        SDL window titled BoxBoi, casts a ray through every pixel, and shades
        the sphere, box, or ground plane that ray hits. The source is{" "}
        <a href="https://github.com/Tencianity/appalhack2026">appalhack2026</a>.
      </p>

      <h2>Features</h2>
      <ul className="feature-list">
        <li>
          <strong>Shapes</strong>
          <span>
            Sphere, box, quad, and an infinite ground plane. Hits are grouped in
            a bounding-volume hierarchy so extra objects stay cheap to test.
          </span>
        </li>
        <li>
          <strong>Checker floor</strong>
          <span>
            The ground plane is a blue checkerboard with dark lines along the
            grid.
          </span>
        </li>
        <li>
          <strong>Soft shadows</strong>
          <span>
            A point light falls off with distance and is tested with eight
            jittered shadow rays. A dim ambient light keeps the dark side from
            going black.
          </span>
        </li>
        <li>
          <strong>Tiles and threads</strong>
          <span>
            Each frame is split into 16-pixel tiles, traced on a thread pool,
            averaged with the frames before it, and gamma-corrected.
          </span>
        </li>
      </ul>

      <h2>Look around</h2>
      <p>
        The picture below is traced in the browser with that same shading, so
        the scene can be turned without building the C program. Drag to orbit,
        and scroll to move closer or farther. The first pass is quick and
        grainy. Later samples settle the shadow edges.
      </p>

      <div className="demo">
        <canvas
          ref={canvasRef}
          className="trace-view"
          width={WIDTH}
          height={HEIGHT}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
        <p className="status">{status}</p>
        <button
          type="button"
          className="choice"
          onClick={() => {
            setSamples(0);
            setView(INITIAL_VIEW);
          }}
        >
          Reset view
        </button>
      </div>
    </main>
  );
}

export default Raytracer;
