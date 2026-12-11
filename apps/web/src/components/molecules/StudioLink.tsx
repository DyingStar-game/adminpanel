import { ExternalLinkIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface StudioLinkProps {
  /** The studio's page (its public address, ADR 0033). */
  href: string;
  label: string;
  /** Its accessible name when the label alone is not enough (a row's NPC). */
  ariaLabel?: string;
  /** Said to screen readers and on hover: it opens in a new tab. */
  newTab: string;
  size?: 'xs' | 'sm';
}

/**
 * A link to the cluster NPC client's studio (ADR 0033), where how its NPCs live is managed: a
 * button-styled link opening a new tab (the studio signs the person in with the same Keycloak).
 */
export function StudioLink({ href, label, ariaLabel, newTab, size = 'xs' }: StudioLinkProps) {
  return (
    <Button asChild size={size} variant="outline">
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        title={newTab}
        aria-label={`${ariaLabel ?? label} (${newTab})`}
      >
        {label}
        <ExternalLinkIcon data-icon="inline-end" />
      </a>
    </Button>
  );
}
