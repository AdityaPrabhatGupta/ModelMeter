import { useEffect, useState } from 'react';
import { Alert, AlertTitle, Box, Button, Stack, Typography } from '@mui/material';
import { AiIntakeClientError } from '../services/aiIntake';
import type { RetryGuidance } from '../types/aiIntake';

const isDailyQuotaError = (error: AiIntakeClientError): boolean =>
  error.code === 'AI_DAILY_QUOTA_REACHED' || error.retry?.retryReason === 'daily_quota_exhausted';

const isProviderRateLimitError = (error: AiIntakeClientError): boolean =>
  error.code === 'AI_PROVIDER_RATE_LIMITED' ||
  error.retry?.retryReason === 'provider_rate_limit' ||
  error.retry?.retryReason === 'provider_rate_limit_estimated';

const resolveCountdownTargetMs = (retry: RetryGuidance | undefined, nowMs: number): number | undefined => {
  if (!retry) return undefined;
  if (typeof retry.retryAfterSeconds === 'number' && Number.isFinite(retry.retryAfterSeconds) && retry.retryAfterSeconds > 0) {
    return nowMs + Math.ceil(retry.retryAfterSeconds) * 1000;
  }
  if (retry.retryAt) {
    const parsed = Date.parse(retry.retryAt);
    if (Number.isFinite(parsed) && parsed > nowMs) return parsed;
  }
  return undefined;
};

/**
 * Formats seconds into a concise human-readable duration.
 */
export function formatRetryDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.ceil(totalSeconds));
  if (seconds < 60) return `${seconds} second${seconds === 1 ? '' : 's'}`;
  if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    const minLabel = `${minutes} minute${minutes === 1 ? '' : 's'}`;
    return remainder > 0 ? `${minLabel} ${remainder} second${remainder === 1 ? '' : 's'}` : minLabel;
  }
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const hourLabel = `${hours} hour${hours === 1 ? '' : 's'}`;
  return minutes > 0 ? `${hourLabel} ${minutes} minute${minutes === 1 ? '' : 's'}` : hourLabel;
}

const formatLocalTime = (iso: string | undefined): string | undefined => {
  if (!iso) return undefined;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return undefined;
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(ms));
};

const formatLocalDateTime = (iso: string | undefined): string | undefined => {
  if (!iso) return undefined;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return undefined;
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ms));
};

/**
 * Tracks a per-second countdown for temporary provider rate-limit errors without auto-retrying.
 */
export function useRetryCountdown(error: unknown): number {
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  useEffect(() => {
    if (!(error instanceof AiIntakeClientError) || isDailyQuotaError(error) || !isProviderRateLimitError(error)) {
      setRemainingSeconds(0);
      return;
    }

    const targetMs = resolveCountdownTargetMs(error.retry, Date.now());
    if (!targetMs) {
      setRemainingSeconds(0);
      return;
    }

    const computeRemaining = () => Math.max(0, Math.ceil((targetMs - Date.now()) / 1000));
    const initial = computeRemaining();
    setRemainingSeconds(initial);
    if (initial <= 0) return;

    const timer = window.setInterval(() => {
      const next = computeRemaining();
      setRemainingSeconds(next);
      if (next <= 0) window.clearInterval(timer);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [error]);

  return remainingSeconds;
}

interface AiIntakeErrorAlertProps {
  error: unknown;
  remainingSeconds: number;
  canRetry: boolean;
  isRetrying: boolean;
  onRetry: () => void;
}

/**
 * Renders structured AI intake error guidance, local retry times, and manual retry controls.
 */
export function AiIntakeErrorAlert({
  error,
  remainingSeconds,
  canRetry,
  isRetrying,
  onRetry,
}: AiIntakeErrorAlertProps) {
  if (!(error instanceof AiIntakeClientError)) {
    const fallbackMessage = error instanceof Error ? error.message : 'AI intake could not parse this description.';
    return (
      <Alert severity="error" sx={{ mt: 1.5 }}>
        {fallbackMessage}
      </Alert>
    );
  }

  if (isDailyQuotaError(error)) {
    const localReset = formatLocalDateTime(error.retry?.retryAt);
    return (
      <Alert severity="error" sx={{ mt: 1.5 }}>
        <AlertTitle>Daily AI intake quota reached</AlertTitle>
        <Typography variant="body2">
          Today&apos;s AI intake quota has been used. Manual workload entry below is still available.
        </Typography>
        <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
          {localReset
            ? `Quota resets at 00:00 UTC (${localReset} local time).`
            : 'Please try again after the daily quota resets at 00:00 UTC.'}
        </Typography>
      </Alert>
    );
  }

  if (isProviderRateLimitError(error)) {
    const isEstimated = error.retry?.retryReason === 'provider_rate_limit_estimated';
    const localRetryTime = formatLocalTime(error.retry?.retryAt);
    const hasRetryGuidance = Boolean(error.retry);

    return (
      <Alert severity="error" sx={{ mt: 1.5 }}>
        <AlertTitle>AI service temporarily busy</AlertTitle>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1.5}>
          <Box>
            <Typography variant="body2">Groq is receiving too many requests right now.</Typography>
            <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
              {remainingSeconds > 0
                ? isEstimated
                  ? `Estimated wait: please try again in ${formatRetryDuration(remainingSeconds)}.`
                  : `Please try again in ${formatRetryDuration(remainingSeconds)}.`
                : hasRetryGuidance
                  ? 'You can try AI intake again now.'
                  : 'Wait a moment and try again, or enter your workloads manually below.'}
              {remainingSeconds > 0 && localRetryTime
                ? ` (${isEstimated ? 'Estimated' : 'Expected'} retry time: ${localRetryTime})`
                : ''}
            </Typography>
          </Box>
          <Button
            type="button"
            variant="outlined"
            color="inherit"
            size="small"
            disabled={remainingSeconds > 0 || !canRetry || isRetrying}
            onClick={onRetry}
            sx={{ flexShrink: 0 }}
          >
            {remainingSeconds > 0 ? `Retry in ${remainingSeconds}s` : 'Try AI intake again'}
          </Button>
        </Stack>
      </Alert>
    );
  }

  if (error.code === 'NETWORK_ERROR') {
    return (
      <Alert severity="error" sx={{ mt: 1.5 }}>
        <AlertTitle>Connection error</AlertTitle>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1.5}>
          <Typography variant="body2">{error.message}</Typography>
          <Button
            type="button"
            variant="outlined"
            color="inherit"
            size="small"
            disabled={!canRetry || isRetrying}
            onClick={onRetry}
            sx={{ flexShrink: 0 }}
          >
            Try AI intake again
          </Button>
        </Stack>
      </Alert>
    );
  }

  return (
    <Alert severity="error" sx={{ mt: 1.5 }}>
      {error.message}
    </Alert>
  );
}
