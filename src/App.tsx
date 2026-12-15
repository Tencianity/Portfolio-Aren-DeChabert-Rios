import { useState, useRef, useEffect } from "react";
import "./App.css";
import Home from "./Home.tsx";
import About from "./About.tsx";

function App() {
  const [count, setCount] = useState(0);
  const [page, setPage] = useState("home");
  //  const clickerRef = useRef(null);

  //  useEffect(() => {
  //    document.querySelector("#menu-toggle").setAttribute("checked", "true");
  //  }, []);

  return (
    <>
      <div className="sidebar">
        <input className="hamburger" id="menu-toggle" type="checkbox" />
        <label className="menu-button" htmlFor="menu-toggle">
          <div
            onClick={() => document.querySelector("#menu-toggle").setAttribute("checked", "true")}
            className="click-block"
          >
            <span></span>
          </div>
        </label>

        <div className="sidebar-main">
          <button className="nav-button" onClick={() => setPage("home")}>
            Home
          </button>
          <button className="nav-button" onClick={() => setPage("about")}>
            About
          </button>
        </div>

        <div className="sidebar-footer"></div>
      </div>

      {page == "home" && <Home />}
      {page == "about" && <About />}
    </>
  );
}

export default App;
