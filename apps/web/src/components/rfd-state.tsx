import { Badge } from '#/components/ui/badge';
import { IconExternalLink } from '@tabler/icons-react';
import { Link } from '@tanstack/react-router';

const stateVariants = {
  ideation: 'outline',
  prediscussion: 'outline',
  discussion: 'secondary',
  published: 'default',
  committed: 'default',
  unknown: 'outline',
} as {
  [k: string]: 'outline' | 'secondary' | 'default';
};

export const RfdState = ({ state, className, link }: { state: string | null; className?: string; link?: string }) => {
  if (!state || !Object.keys(stateVariants).includes(state)) {
    state = 'unknown';
  }

  return (
    <Badge
      variant={stateVariants[state]}
      className={className}
      render={
        link ? (
          <Link
            to={link}
            target="_blank"
          />
        ) : undefined
      }
    >
      {state ?? 'unknown'}
      {link && <IconExternalLink className="ml-1 h-3 w-3 shrink-0" />}
    </Badge>
  );
};
