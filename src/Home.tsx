import "./App.css";

function Home() {
  return (
    <main className="page">
      <h1>Home</h1>
      <p>
        This site is a pseudo-resume for the programming projects I have made
        as a computer scientist. Each page takes one project and shows what it
        does, the features it actually implements, and a way to try the work
        instead of only reading about it.
      </p>
      <p>
        The first project is a C image filter. Open Filter in the menu to see
        the effects it can apply, then run them on a BMP or PNG of your own.
        Tracer is a ray tracer a partner and I wrote for Appalhack 2026. The
        page draws a scene with the same shading and lets you turn it around.
        Escape Guy is a Unity game two teammates and I finished in 24 hours at
        the 2025 Appalachian State hackathon.
      </p>
    </main>
  );
}

export default Home;
