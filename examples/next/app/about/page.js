// A second route, to show that moving between routes and morphing inside the stage do not get in each other's way.
export const metadata = { title: 'About this example' };

export default function About() {
  return (
    <article className="about">
      <h1>About this example</h1>
      <p>
        The orders page is one route. Its screens are JSON written on the server (<code>app/api/screen/route.js</code>)
        and drawn by <code>&lt;MorphStage&gt;</code> in a client component (<code>app/stage.js</code>).
        An order is a card on the list and the heading on its own screen, so it moves instead of being replaced.
      </p>
      <p>This page is an ordinary route. Going back to the orders starts them again from the first screen.</p>
    </article>
  );
}
