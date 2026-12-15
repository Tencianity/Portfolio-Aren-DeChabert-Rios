import { useState } from "react";
import "./App.css";

function About() {
  const [count, setCount] = useState(0);
  const [page, setPage] = useState("about");

  return (
    <>
      <h1> About </h1>
    </>
  );
}

export default About;
