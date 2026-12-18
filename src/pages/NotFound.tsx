import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main
      lang="fr"
      className="min-h-screen bg-[#F9F4EC] px-6 py-24 text-[#115334]"
    >
      <div className="mx-auto max-w-2xl">
        <p className="font-semibold">Erreur 404</p>
        <h1 className="mt-4 text-4xl font-bold">Page introuvable</h1>
        <p className="mt-6">
          Cette page n’existe pas ou n’est plus disponible.
        </p>
        <nav
          aria-label="Retrouver une page publique"
          className="mt-8 flex flex-wrap gap-6 underline"
        >
          <Link to="/">Accueil</Link>
          <Link to="/campagnes">Campagnes</Link>
          <Link to="/projets">Appels à projets</Link>
        </nav>
      </div>
    </main>
  );
}
