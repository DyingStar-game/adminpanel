import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { LawEditPage } from '@/pages/LawEditPage';

function LawEditRoute() {
  const { lawId } = Route.useParams();
  const navigate = useNavigate();
  const open = (id: string) =>
    void navigate({ to: '/laws/$lawId', params: { lawId: id }, replace: true });
  return <LawEditPage key={lawId} lawId={lawId} onSaved={open} onCancel={() => open(lawId)} />;
}

export const Route = createFileRoute('/laws/$lawId/edit')({ component: LawEditRoute });
