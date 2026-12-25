import { useMutation } from '@tanstack/react-query';
import { changeEmail, login, resendVerificationCode, signup, verifyEmail } from '../services/auth';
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
