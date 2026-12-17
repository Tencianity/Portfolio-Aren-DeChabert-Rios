import { useRef, useState } from "react";
import "./App.css";
import Home from "./Home.tsx";
import Filter from "./Filter.tsx";
import Raytracer from "./Raytracer.tsx";
import Escape from "./Escape.tsx";

function App() {
  const [page, setPage] = useState("home");
  const menuRef = useRef<HTMLInputElement>(null);

  function openPage(next: string) {
    setPage(next);
    if (menuRef.current) menuRef.current.checked = false;
  }

  return (
    <>
      <div className="sidebar">
        <input ref={menuRef} className="hamburger" id="menu-toggle" type="checkbox" />
        <label className="menu-button" htmlFor="menu-toggle">
          <div
            onClick={() =>
              document.querySelector<HTMLInputElement>("#menu-toggle")?.setAttribute("checked", "true")
            }
            className="click-block"
          >
            <span></span>
          </div>
        </label>

        <div className="sidebar-main">
          <button className="nav-button" onClick={() => openPage("home")}>
            Home
          </button>
          <button className="nav-button" onClick={() => openPage("filter")}>
            Filter
          </button>
          <button className="nav-button" onClick={() => openPage("tracer")}>
            Tracer
          </button>
          <button className="nav-button" onClick={() => openPage("escape")}>
            Escape Guy
          </button>
        </div>

        <div className="sidebar-footer"></div>
      </div>

      {page == "home" && <Home />}
      {page == "filter" && <Filter />}
      {page == "tracer" && <Raytracer />}
      {page == "escape" && <Escape />}
    </>
  );
}

export default App;
