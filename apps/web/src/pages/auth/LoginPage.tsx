import { zodResolver } from '@hookform/resolvers/zod';
import {
  Anchor,
  Box,
  Button,
  PasswordInput,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconAt, IconLock } from '@tabler/icons-react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, type Location } from 'react-router-dom';
import { useLogin } from '@/api/queries';
import { AuthFormError } from '@/components/auth';
import { ROUTE_PATHS } from '@/routes/paths';
import { loginSchema, type LoginFormValues } from '@/schema';

const LoginPage = () => {
  const location = useLocation();
  const from = (location.state as { from?: Location } | null)?.from;
  const login = useLogin(from ? from.pathname + from.search : undefined);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  return (
    <Box>
      <Title
        order={1}
        className='text-2xl font-semibold text-default sm:text-3xl'
      >
        Mirë se u kthyet
      </Title>
      <Text className='mt-2 text-sm text-secondary'>
        Hyni për të menaxhuar partnerët, furnitorët dhe instalimet.
      </Text>

      <form
        noValidate
        onSubmit={(e) => void handleSubmit((v) => login.mutate(v))(e)}
        className='mt-5 flex flex-col gap-3 sm:mt-6'
      >
        <AuthFormError error={login.error} />

        <TextInput
          label='Email-i'
          type='email'
          autoComplete='email'
          placeholder='ju@acsolar.com'
          size='md'
          leftSection={<IconAt size={18} />}
          {...register('email')}
          error={errors.email?.message}
        />
        <PasswordInput
          label='Fjalëkalimi'
          autoComplete='current-password'
          placeholder='Fjalëkalimi juaj'
          size='md'
          leftSection={<IconLock size={18} />}
          {...register('password')}
          error={errors.password?.message}
        />

        <Button
          type='submit'
          size='md'
          fullWidth
          mt='xs'
          loading={login.isPending}
          className='shadow-md shadow-primary/25'
        >
          Hyr
        </Button>
      </form>

      <Text className='mt-5 text-center text-sm text-secondary'>
        I ri në ACSOLAR?{' '}
        <Anchor
          component={Link}
          to={ROUTE_PATHS.REGISTER}
          className='font-medium text-primary-fg'
        >
          Regjistrohu
        </Anchor>
      </Text>
    </Box>
  );
};

export default LoginPage;
