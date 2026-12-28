import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router';
import { LawPage } from '@/pages/LawPage';

function LawRoute() {
  const { lawId } = Route.useParams();
  const navigate = useNavigate();
  const router = useRouter();
  return (
    <LawPage
      lawId={lawId}
      onBack={() =>
        router.history.canGoBack()
          ? router.history.back()
          : void navigate({ to: '/laws', search: { tab: 'laws', page: 1 } })
      }
      onEdit={() => void navigate({ to: '/laws/$lawId/edit', params: { lawId } })}
      onCopy={() => void navigate({ to: '/laws/new', search: { from: lawId } })}
      onOpenLaw={(id) => void navigate({ to: '/laws/$lawId', params: { lawId: id } })}
      onOpenPlayer={(playerId) => void navigate({ to: '/players/$playerId', params: { playerId } })}
    />
  );
}

export const Route = createFileRoute('/laws/$lawId/')({ component: LawRoute });
