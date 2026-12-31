import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { LawImportPage } from '@/pages/LawImportPage';

function LawImportRoute() {
  const navigate = useNavigate();
  return (
    <LawImportPage
      onBack={() => void navigate({ to: '/laws', search: { tab: 'laws', page: 1 } })}
      onOpenLaw={(lawId) => void navigate({ to: '/laws/$lawId', params: { lawId } })}
    />
  );
}

export const Route = createFileRoute('/laws/import')({ component: LawImportRoute });
