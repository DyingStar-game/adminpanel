import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { LawNewSearchSchema } from '@/lib/laws';
import { LawEditPage } from '@/pages/LawEditPage';

function LawNewRoute() {
  const { from } = Route.useSearch();
  const navigate = useNavigate();
  return (
    <LawEditPage
      key={from}
      fromId={from}
      onSaved={(lawId) => void navigate({ to: '/laws/$lawId', params: { lawId }, replace: true })}
      onCancel={() => void navigate({ to: '/laws', search: { tab: 'laws', page: 1 } })}
    />
  );
}

export const Route = createFileRoute('/laws/new')({
  validateSearch: LawNewSearchSchema,
  component: LawNewRoute,
});
