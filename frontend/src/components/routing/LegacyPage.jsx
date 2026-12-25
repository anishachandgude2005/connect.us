import { useNavigate, useOutletContext } from 'react-router';
import { ROUTES } from '../../constants/routes';
import { useSession } from '../../hooks/useSession';

/**
 * Adapter for module pages not yet rebuilt: they still expect `user`, the header `searchQuery`
 * and an `onNavigate(navId)` callback. Their nav ids are the same as the ROUTES keys.
 * Remove a page from here as its module is migrated.
 */
export default function LegacyPage({ component: Page }) {
  const navigate = useNavigate();
  const { user } = useSession();
  const { searchQuery } = useOutletContext();

  return (
    <Page
      user={user}
      searchQuery={searchQuery}
      onNavigate={(navId) => navigate(ROUTES[navId] ?? ROUTES.dashboard)}
    />
  );
}
