import { initials } from "@/lib/data";
import { Stage, STAGES } from "@/lib/types";

/** A circle with the person's or company's initials. The name is always written beside it. */
export const Avatar = ({ name }: { name: string }) => (
  <span className="avatar" aria-hidden="true">
    {initials(name)}
  </span>
);

export const StageBadge = ({ stage }: { stage: Stage }) => (
  <span className="badge" data-stage={STAGES.indexOf(stage)}>
    {stage}
  </span>
);

export const Named = ({ name }: { name: string }) =>
  name ? (
    <span className="named">
      <Avatar name={name} />
      {name}
    </span>
  ) : null;
