import { Box, Button, Text } from '@mantine/core';
import { IconTruckDelivery } from '@tabler/icons-react';
import { Card } from '@/components/common';
import {
  ENGINEER_BUTTON,
  MATERIAL_REQUEST_LOOKS,
  TONE_TEXT_CLASSES,
} from '@/config';
import { MaterialRequestStatus, type IMaterialRequest } from '@/interfaces';
import { formatDayLabel, requestLine } from '@/utils';

type MaterialRequestCardProps = {
  request: IMaterialRequest;
  onConfirm: (request: IMaterialRequest) => void;
};

/**
 * "Kërkesat e tua": one request, where it stands in one line (with
 * Besi's reason when refused), and once approved the button to confirm
 * the pickup.
 */
const MaterialRequestCard = ({
  request,
  onConfirm,
}: MaterialRequestCardProps) => {
  const look = MATERIAL_REQUEST_LOOKS[request.status];
  return (
    <Card padding='none' className='flex flex-col gap-3 p-4'>
      <Box>
        <Text className='text-base font-semibold text-default'>
          {requestLine(request)}
        </Text>
        <Text className='text-sm text-secondary'>
          Kërkuar {formatDayLabel(request.createdAt, { time: true })}
        </Text>
        <Text
          className={`mt-1 flex items-center gap-1.5 text-base font-semibold ${TONE_TEXT_CLASSES[look.tone]}`}
        >
          <look.icon size={20} aria-hidden />
          {look.label}
        </Text>
        {request.status === MaterialRequestStatus.REJECTED &&
          request.rejectReason && (
            <Text className='text-base text-default'>
              Arsyeja: {request.rejectReason}
            </Text>
          )}
      </Box>
      {request.status === MaterialRequestStatus.APPROVED && (
        <Button
          size='lg'
          fullWidth
          leftSection={<IconTruckDelivery size={22} aria-hidden />}
          onClick={() => onConfirm(request)}
          {...ENGINEER_BUTTON.ink}
        >
          Konfirmo shkarkimin
        </Button>
      )}
    </Card>
  );
};

export default MaterialRequestCard;
