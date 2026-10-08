import { Box, Button, Code, Text, Title } from '@mantine/core';
import { IconRefresh, IconSunOff } from '@tabler/icons-react';
import { isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { Card, IconTile } from '@/components/common';

const describe = (error: unknown) => {
  if (isRouteErrorResponse(error)) return `${error.status} ${error.statusText}`;
  return error instanceof Error ? error.message : String(error);
};

// Shown instead of React Router's developer screen when a page crashes.
// Most often after the dev server restarts or a new version is deployed
// while the tab was open, which a reload fixes.
const ErrorPage = () => {
  const error = useRouteError();

  return (
    <Box className='flex min-h-dvh items-center justify-center bg-canvas p-6'>
      <Card padding='lg' className='w-full max-w-md text-center shadow-raised'>
        <IconTile
          icon={IconSunOff}
          tone='warning'
          size='lg'
          className='mx-auto'
        />
        <Title order={2} className='mt-5 text-xl font-semibold text-default'>
          Diçka shkoi keq
        </Title>
        <Text className='mt-2 text-sm text-secondary'>
          Faqja nuk u ngarkua. Zakonisht rifreskimi e rregullon, sidomos
          menjëherë pasi aplikacioni është rinisur ose përditësuar.
        </Text>
        <Button
          mt='lg'
          leftSection={<IconRefresh size={18} />}
          onClick={() => window.location.reload()}
        >
          Rifresko faqen
        </Button>
        <Code block className='mt-6 whitespace-pre-wrap text-left text-xs'>
          {describe(error)}
        </Code>
      </Card>
    </Box>
  );
};

export default ErrorPage;
