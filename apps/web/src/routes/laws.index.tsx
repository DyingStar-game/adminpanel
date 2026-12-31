import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { LawsSearchSchema } from '@/lib/laws';
import { LawsPage } from '@/pages/LawsPage';

function LawsRoute() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: '/laws/' });
  return (
    <LawsPage
      search={search}
      onSearchChange={(next) => void navigate({ search: next, replace: true })}
      onNewLaw={() => void navigate({ to: '/laws/new', search: {} })}
      onImport={() => void navigate({ to: '/laws/import' })}
      onOpenLaw={(lawId) => void navigate({ to: '/laws/$lawId', params: { lawId } })}
      onOpenPlayer={(playerId) => void navigate({ to: '/players/$playerId', params: { playerId } })}
    />
  );
}

export const Route = createFileRoute('/laws/')({
  validateSearch: LawsSearchSchema,
  component: LawsRoute,
});
