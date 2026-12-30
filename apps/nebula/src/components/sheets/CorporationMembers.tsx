import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pagination } from '@/components/molecules/Pagination';
import { MemberRankDialog } from '@/components/organisms/MemberRankDialog';
import { RemoveMemberDialog } from '@/components/organisms/RemoveMemberDialog';
import { Button } from '@/components/ui/button';
import { useCorporationMembers, type useCorporation } from '@/hooks/useOrganisations';
import { MODERATION_PAGE_SIZE } from '@/lib/moderationSearch';
import { corporationMembers, organisationRoles } from '@/lib/organisations';
import { useView } from '~/stores/view';

type Corporation = NonNullable<ReturnType<typeof useCorporation>['data']>;
type Member = ReturnType<typeof corporationMembers>[number];

interface CorporationMembersProps {
  corporation: Corporation;
  /** Ranks and departures, for who runs it. */
  managing: boolean;
}

/** Who is in a corporation and at which rank; its CEO only leaves by a transfer. */
export function CorporationMembers({ corporation, managing }: CorporationMembersProps) {
  const { t } = useTranslation();
  const goTo = useView((s) => s.goTo);
  const [page, setPage] = useState(1);
  const [asked, setAsked] = useState<{ act: 'rank' | 'remove'; member: Member } | null>(null);
  const { data } = useCorporationMembers(corporation.id, page);
  const close = () => setAsked(null);
  return (
    <>
      <ul className="flex flex-col gap-2">
        {corporationMembers(data?.items ?? []).map((member) => (
          <li key={member.playerId} className="flex items-center justify-between gap-2 text-sm">
            <span className="min-w-0">
              <button
                type="button"
                className="block max-w-full truncate text-link hover:underline"
                onClick={() => goTo({ kind: 'player', id: member.playerId })}
              >
                {member.displayName}
              </button>
              <span className="block text-xs text-fg-3">{member.role}</span>
            </span>
            {managing && !member.head && (
              <span className="flex shrink-0 gap-1.5">
                {(['rank', 'remove'] as const).map((act) => (
                  <Button
                    key={act}
                    size="xs"
                    variant="outline"
                    onClick={() => setAsked({ act, member })}
                  >
                    {t(`organisations.manage.${act}`)}
                  </Button>
                ))}
              </span>
            )}
          </li>
        ))}
      </ul>
      {data && data.total > MODERATION_PAGE_SIZE && (
        <Pagination
          page={page}
          pageSize={MODERATION_PAGE_SIZE}
          total={data.total}
          onPageChange={setPage}
        />
      )}
      {asked?.act === 'rank' && (
        <MemberRankDialog
          corporationId={corporation.id}
          member={asked.member}
          ranks={organisationRoles(corporation.ranks).filter((r) => !r.head)}
          onClose={close}
        />
      )}
      {asked?.act === 'remove' && (
        <RemoveMemberDialog corporation={corporation} member={asked.member} onClose={close} />
      )}
    </>
  );
}
