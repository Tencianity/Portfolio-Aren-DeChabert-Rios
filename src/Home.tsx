import { useState } from "react";
import "./App.css";

function Home() {
  const [count, setCount] = useState(0);
  const [page, setPage] = useState("home");

  return (
    <>
      <h1> Home </h1>
    </>
  );
}

export default Home;
