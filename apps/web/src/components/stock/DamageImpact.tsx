import { Text } from '@mantine/core';
import { TONE_TEXT_CLASSES, type StatusLook } from '@/config';

/** One line with an icon: what a waiting report does to the stock. */
const DamageImpact = ({ look }: { look: StatusLook }) => {
  const ImpactIcon = look.icon;
  return (
    <Text
      className={`flex items-center gap-1.5 text-[13px] font-medium ${TONE_TEXT_CLASSES[look.tone]}`}
    >
      <ImpactIcon size={16} aria-hidden className='shrink-0' />
      {look.label}
    </Text>
  );
};

export default DamageImpact;
