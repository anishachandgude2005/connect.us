import { RESEND_COOLDOWN_SECONDS } from '../constants/ui';
import { useCountdown } from './useCountdown';

const TOO_MANY_REQUESTS = 429;

/**
 * Runs a "send a new code" mutation and counts down until the next one is allowed.
 * A 429 is shown as the countdown on the button rather than as an error.
 */
export function useResendCooldown(resendMutation) {
  const cooldown = useCountdown();

  function resend(variables) {
    resendMutation.mutate(variables, {
      onSuccess: () => cooldown.start(RESEND_COOLDOWN_SECONDS),
      onError: (error) => {
        if (error.data?.retry_after) cooldown.start(error.data.retry_after);
      },
    });
  }

  return {
    resend,
    secondsLeft: cooldown.secondsLeft,
    error: resendMutation.error?.status === TOO_MANY_REQUESTS ? '' : resendMutation.error?.message,
  };
}
