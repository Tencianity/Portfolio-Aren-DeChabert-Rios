import "./App.css";

function Escape() {
  return (
    <main className="page">
      <h1>Mission: Escape Guy</h1>
      <p>
        Two teammates and I made this Unity game for the 2025 Appalachian State
        hackathon. All three of us were first-year computer science students.
        We workshopped the idea for about a week, then built the whole Unity
        project, including the pixel art, in 24 hours. It won the beginner
        category.
      </p>
      <p>
        I wrote the C# for the player, the enemies, and most of the other
        scripted logic. The original script files are gone, so the notes below
        are the behavior that shipped in the{" "}
        <a href="https://github.com/Tencianity/Mission-Escape-Guy-Executable">Windows build</a>.
      </p>

      <div className="shots">
        <figure>
          <img
            src={`${import.meta.env.BASE_URL}escape-field.png`}
            alt="Mission: Escape Guy, with the red character, a blue enemy, water, and a round structure"
          />
          <figcaption>
            The red character, a blue enemy, and the round structure beside the
            water.
          </figcaption>
        </figure>
        <figure>
          <img
            src={`${import.meta.env.BASE_URL}escape-play.png`}
            alt="Mission: Escape Guy, with the timer at 52 and the character in the grass"
          />
          <figcaption>
            Health, shield, and the match timer while the character is out in
            the grass.
          </figcaption>
        </figure>
      </div>

      <h2>The player</h2>
      <p>
        <code>TheGuy</code> reads the Horizontal and Vertical axes, stores that
        vector normalized, and turns toward the mouse with <code>Atan2</code>.
        Left click spawns <code>Prefabs/Bullet</code> at the launch offset and
        marks the shot as the player’s. Movement speed starts at 8. Each
        physics step checks the tile under the character: <code>Tiles_0</code>{" "}
        keeps full speed, <code>Tiles_1</code> cuts it in half, and every other
        tile, including water, multiplies it by 0.25.
      </p>
      <pre>
        <code>{`float scale = 1f;
if (tile.name != "Tiles_0")
  scale = tile.name == "Tiles_1" ? 0.5f : 0.25f;

body.linearVelocity = new Vector2(
  moveDirection.x * moveSpeed * scale,
  moveDirection.y * moveSpeed * scale);`}</code>
      </pre>
      <p>
        Health starts at 20 and shield at 10. A hit spends shield first, and
        only the leftover reaches health. One shield point returns every 10
        seconds, clamped at 10. <code>setHealth</code> ignores a negative
        value, so a blow that would pass through zero leaves the old health in
        place. At exactly 0, the end menu loads.
      </p>
      <pre>
        <code>{`int left = shield - damage;
if (left < 0) {
  setShield(0);
  setHealth(health - (left * -1));
} else {
  setShield(shield - damage);
}`}</code>
      </pre>
      <p>
        The menu will not start the match until a color is chosen. That choice
        is a flag on <code>playerData</code>, and <code>checkColor</code> copies
        it onto the sprite and the animator.
      </p>

      <h2>Enemies</h2>
      <p>
        <code>EnemySpawner</code> waits a random 0.5 to 1 second, picks a point
        in the square from -110 to 110, and snaps it to the edge of its
        collider. A tile named <code>Tile_3</code> counts as rock and the spawn
        is skipped. Otherwise a roll from 0 to 19 chooses the prefab: 0–10 is
        the turtle, 11–14 is the big back, and 15–19 is the psy guy. Spawning
        stops at 2000 enemies.
      </p>
      <p>
        The turtle chases inside its attack range and otherwise walks toward a
        portal point. Overlapping the player plays the attack and calls{" "}
        <code>takeDamage(1)</code> at most once a second. The psy guy uses the
        same range split and fires every 2 seconds, with the bullet marked as
        an enemy shot.
      </p>

      <h2>The map and the clock</h2>
      <p>
        <code>WorldGenerator</code> fills a 255 by 255 tilemap. Each cell mixes{" "}
        <code>PerlinNoise.Noise</code> at two scales, pulls the middle of the
        island toward 0.5, and forces cells near the border up so the rim
        becomes stone. The thresholds after that mix are deep water, water,
        grass, and stone.
      </p>
      <pre>
        <code>{`double x = i / 255.0 + 0.5;
double y = j / 255.0 + 0.5;
double broad = PerlinNoise.Noise(x * 10, y * 10);
double detail = PerlinNoise.Noise(x * 80, y * 80);
double sample = (broad + 0.25 * detail) / 1.25;
// the center is pulled toward 0.5, then 50 / edge^2 is added

if (sample < 0.2) map.SetTile(cell, DeepWater);
else if (sample < 0.4) map.SetTile(cell, Water);
else if (sample < 0.8) map.SetTile(cell, Grass);
else map.SetTile(cell, Stone);`}</code>
      </pre>
      <p>
        <code>TimeKeeper</code> starts at 180 seconds, prints the ceiling of
        the time left, and loads the end menu when the clock runs out.
      </p>
    </main>
  );
}

export default Escape;
