import credits from '../photo-credits.json';

const LICENCES = {
  'Unsplash License': 'https://unsplash.com/license',
  'Pexels License': 'https://www.pexels.com/license/',
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
};

export default function Credits({ items }) {
  return (
    <section aria-labelledby="credits-title">
      <h1 id="credits-title">Photo credits</h1>
      <p className="lead">The dish photos come from Unsplash, Pexels and Wikimedia Commons. They are free to use under the licence named beside each one and are shown resized and cropped; some were lightly edited. They are not photos of this canteen&rsquo;s food.</p>
      <ul className="credits">
        {credits.map((c) => (
          <li key={c.slug}>
            <b>{items.find((m) => m.photo === c.slug)?.name ?? c.slug}</b>
            <span>Photo by {c.author}. Licence <a href={LICENCES[c.licence]} target="_blank" rel="noreferrer">{c.licence}</a>.</span>
            <a href={c.source} target="_blank" rel="noreferrer">Original photo</a>
          </li>
        ))}
      </ul>
      <a className="btn" href="#/menu">Back to the menu</a>
    </section>
  );
}
