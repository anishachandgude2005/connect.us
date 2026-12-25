import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '../constants/queryKeys';
import {
  changeEmail,
  completeAccountSetup,
  fetchAccountSetup,
  login,
  resendAccountSetupCode,
  resendVerificationCode,
  signup,
  verifyAccountSetupEmail,
  verifyEmail,
} from '../services/auth';
import { setDevVerificationCode, startSession, updateSession } from '../services/session';

export function useLogin() {
  return useMutation({
    mutationFn: ({ email, password }) => login({ email, password }),
    onSuccess: (data, { remember }) => {
      startSession(data, remember);
      setDevVerificationCode(data.dev_verification_code);
    },
  });
}

export function useSignup() {
  return useMutation({
    mutationFn: signup,
    onSuccess: (data) => {
      startSession(data);
      setDevVerificationCode(data.dev_verification_code);
    },
  });
}

export function useVerifyEmail() {
  return useMutation({
    mutationFn: verifyEmail,
    onSuccess: (data) => {
      updateSession({ user: data.user, family: data.family });
      setDevVerificationCode('');
    },
  });
}

export function useResendVerificationCode() {
  return useMutation({
    mutationFn: resendVerificationCode,
    onSuccess: (data) => setDevVerificationCode(data.dev_verification_code),
  });
}

export function useChangeEmail() {
  return useMutation({
    mutationFn: changeEmail,
    onSuccess: (data) => {
      updateSession({ user: data.user });
      setDevVerificationCode(data.dev_verification_code);
    },
  });
}

/** Who a set-password link is for and whether its email is verified yet. A used or expired link fails with a 404. */
export function useAccountSetup(token) {
  return useQuery({
    queryKey: [...QUERY_KEYS.accountSetup, token],
    queryFn: () => fetchAccountSetup(token),
    enabled: Boolean(token),
    // Refetching on focus would keep re-checking a link the person is in the middle of using.
    staleTime: Infinity,
  });
}

export function useVerifyAccountSetupEmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: verifyAccountSetupEmail,
    onSuccess: (data, { token }) => {
      queryClient.setQueryData([...QUERY_KEYS.accountSetup, token], (current) => ({ ...current, email_verified: true }));
      setDevVerificationCode('');
    },
  });
}

export function useResendAccountSetupCode() {
  return useMutation({
    mutationFn: resendAccountSetupCode,
    onSuccess: (data) => setDevVerificationCode(data.dev_verification_code),
  });
}

/** Sets the password and signs the person in. */
export function useCompleteAccountSetup() {
  return useMutation({ mutationFn: completeAccountSetup, onSuccess: (data) => startSession(data) });
}
