import { isAxiosError } from 'axios';
import { Callout } from '@/components/common';
import { getApiErrorMessage } from '@/utils';

/** Turns a failed login/register request into a message worth reading. */
const describe = (error: unknown) => {
  if (isAxiosError(error)) {
    if (!error.response) {
      return 'Serveri nuk mund të arrihet. A është nestjs-api në punë?';
    }
    if (error.response.status === 404) {
      return 'Serveri nuk mundi ta trajtojë këtë kërkesë. A është nestjs-api i përditësuar?';
    }
  }
  return getApiErrorMessage(error);
};

const AuthFormError = ({ error }: { error: unknown }) =>
  error ? (
    <Callout tone='danger' role='alert'>
      {describe(error)}
    </Callout>
  ) : null;

export default AuthFormError;
