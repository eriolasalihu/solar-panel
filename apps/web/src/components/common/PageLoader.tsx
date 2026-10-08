import { Center, Loader } from '@mantine/core';

/** Full-screen spinner while a page's code is first downloaded. */
const PageLoader = () => (
  <Center className='h-dvh'>
    <Loader color='brand' />
  </Center>
);

export default PageLoader;
