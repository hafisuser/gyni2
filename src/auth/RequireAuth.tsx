import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import type { Space } from './AuthContext';

/**
 * Protège une route d'espace : redirige vers /connexion si l'utilisateur
 * n'est pas authentifié, ou vers son espace d'origine si l'espace demandé
 * ne correspond pas à son rôle.
 */
export default function RequireAuth({
  space,
  children,
}: {
  space: Space;
  children: ReactNode;
}) {
  const { user, isAuthenticated, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading)
    return (
      <p role="status" className="p-8">
        Vérification de la session…
      </p>
    );

  if (!isAuthenticated) {
    return <Navigate to="/connexion" state={{ from: location }} replace />;
  }

  if (user && user.space !== space) {
    return <Navigate to={`/${user.space}`} replace />;
  }

  return <>{children}</>;
}
