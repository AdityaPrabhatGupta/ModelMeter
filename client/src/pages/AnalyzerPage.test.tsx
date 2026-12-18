import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AnalyzerPage } from './AnalyzerPage';
import { analyzeCost } from '../services/costAnalysis';
import { AiIntakeClientError, parseWorkloadDescription } from '../services/aiIntake';
import type { AiIntakeResult, RetryGuidance } from '../types/aiIntake';

vi.mock('../services/costAnalysis', () => ({ analyzeCost: vi.fn() }));
vi.mock('../services/aiIntake', () => ({
  parseWorkloadDescription: vi.fn(),
  AiIntakeClientError: class AiIntakeClientError extends Error {
    constructor(
      public status?: number,
      public code?: string,
      message = '',
      public retry?: RetryGuidance,
    ) {
      super(message);
    }
  },
}));

const sources = {
  provider: 'explicit',
  model: 'explicit',
  monthlyRequests: 'explicit',
  averageInputTokens: 'explicit',
  averageOutputTokens: 'inferred',
  taskType: 'explicit',
  qualityRequirement: 'inferred',
  repeatedPrefixPercentage: 'missing',
  batchEligiblePercentage: 'missing',
} as const;

const extraction = {
  workloads: [
    {
      provider: 'openai' as const,
      model: 'gpt-6.3-astra',
      monthlyRequests: 1000,
      averageInputTokens: 200,
      averageOutputTokens: 50,
      taskType: 'chat' as const,
      qualityRequirement: 'good-enough' as const,
      repeatedPrefixPercentage: 0,
      batchEligiblePercentage: 0,
      fieldSources: sources,
      missingFields: ['repeatedPrefixPercentage', 'batchEligiblePercentage'] as const,
      warnings: ['Use estimates carefully.'],
      clarificationQuestions: ['Is batch processing available?'],
    },
  ],
  warnings: [],
} satisfies AiIntakeResult;

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <AnalyzerPage />
    </QueryClientProvider>,
  );
}

async function parse(text = 'Our chat workload') {
  fireEvent.change(screen.getByPlaceholderText(/example: we use/i), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: /parse with ai/i }));
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(parseWorkloadDescription).mockReset();
  vi.mocked(analyzeCost).mockReset();
});

describe('AnalyzerPage AI intake', () => {
  it('renders a successful extraction with sources, warnings, and questions', async () => {
    vi.mocked(parseWorkloadDescription).mockResolvedValueOnce(extraction);
    renderPage();
    await parse();
    expect(await screen.findByText(/extracted workload 1/i)).toBeInTheDocument();
    expect(screen.getAllByText('explicit value').length).toBeGreaterThan(0);
    expect(screen.getByText('inferred value')).toBeInTheDocument();
    expect(screen.getByText(/Use estimates carefully/)).toBeInTheDocument();
    expect(screen.getByText(/Is batch processing available/)).toBeInTheDocument();
  });

  it('shows loading while parsing and rejects empty descriptions', async () => {
    vi.mocked(parseWorkloadDescription).mockReturnValueOnce(new Promise(() => undefined));
    renderPage();
    expect(screen.getByRole('button', { name: /parse with ai/i })).toBeDisabled();
    await parse();
    expect(await screen.findByRole('button', { name: /parsing description/i })).toBeDisabled();
  });

  it('shows rate-limit and unavailable-service errors while preserving manual entry', async () => {
    vi.mocked(parseWorkloadDescription)
      .mockRejectedValueOnce(new AiIntakeClientError(429, 'AI_RATE_LIMITED', 'Too many intake requests. Please try again shortly.'))
      .mockRejectedValueOnce(new AiIntakeClientError(503, 'AI_NOT_CONFIGURED', 'AI workload intake is not configured.'));
    renderPage();
    await parse('first');
    expect(await screen.findByText(/Too many intake requests/)).toBeInTheDocument();
    await parse('second');
    expect(await screen.findByText(/not configured/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /add workload/i }));
    expect(screen.getByText(/workload 01/i)).toBeInTheDocument();
  });

  it('runs a countdown without auto-retrying, preserves the description, and allows manual retry afterward', async () => {
    vi.useFakeTimers();
    const baseNow = new Date('2026-12-18T11:00:00.000Z');
    vi.setSystemTime(baseNow);

    vi.mocked(parseWorkloadDescription)
      .mockRejectedValueOnce(
        new AiIntakeClientError(429, 'AI_PROVIDER_RATE_LIMITED', 'The AI intake provider is temporarily rate limited.', {
          retryAfterSeconds: 3,
          retryAt: new Date(baseNow.getTime() + 3000).toISOString(),
          retryReason: 'provider_rate_limit',
        }),
      )
      .mockResolvedValueOnce(extraction);

    renderPage();
    const originalText = '10,000 OpenAI chat requests per month';
    fireEvent.change(screen.getByPlaceholderText(/example: we use/i), { target: { value: originalText } });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /parse with ai/i }));
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(screen.getByText('AI service temporarily busy')).toBeInTheDocument();
    expect(screen.getByText('Groq is receiving too many requests right now.')).toBeInTheDocument();
    expect(screen.getByText(/Please try again in 3 seconds\./)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/example: we use/i)).toHaveValue(originalText);

    const retryButton = screen.getByRole('button', { name: /retry in 3s/i });
    expect(retryButton).toBeDisabled();
    expect(screen.getByRole('button', { name: /parse with ai/i })).toBeDisabled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.getByRole('button', { name: /retry in 2s/i })).toBeDisabled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    const enabledRetry = screen.getByRole('button', { name: /try ai intake again/i });
    expect(enabledRetry).toBeEnabled();
    expect(screen.getByRole('button', { name: /parse with ai/i })).toBeEnabled();
    // Must not auto-submit when countdown finishes.
    expect(parseWorkloadDescription).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.click(enabledRetry);
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(parseWorkloadDescription).toHaveBeenCalledTimes(2);
    expect(vi.mocked(parseWorkloadDescription).mock.calls[1][0]).toBe(originalText);
    expect(screen.getByText(/extracted workload 1/i)).toBeInTheDocument();
  });

  it('labels missing-header estimates clearly and handles malformed retry metadata safely', async () => {
    vi.mocked(parseWorkloadDescription).mockRejectedValueOnce(
      new AiIntakeClientError(429, 'AI_PROVIDER_RATE_LIMITED', 'The AI intake provider is temporarily rate limited.', {
        retryAfterSeconds: 30,
        retryAt: new Date(Date.now() + 30_000).toISOString(),
        retryReason: 'provider_rate_limit_estimated',
      }),
    );

    renderPage();
    await parse('Estimated wait check');
    expect(await screen.findByText(/Estimated wait: please try again in 30 seconds\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry in 30s/i })).toBeDisabled();

    cleanup();
    vi.mocked(parseWorkloadDescription).mockRejectedValueOnce(
      new AiIntakeClientError(429, 'AI_PROVIDER_RATE_LIMITED', 'The AI intake provider is temporarily rate limited.'),
    );

    renderPage();
    await parse('Malformed check');
    expect(await screen.findByText(/Wait a moment and try again/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try ai intake again/i })).toBeEnabled();
  });

  it('shows daily quota reset guidance without a short countdown and keeps manual analyzer usable', async () => {
    vi.mocked(parseWorkloadDescription)
      .mockRejectedValueOnce(
        new AiIntakeClientError(429, 'AI_DAILY_QUOTA_REACHED', 'AI intake is temporarily at its daily quota. Please try again tomorrow.', {
          retryAfterSeconds: 7200,
          retryAt: '2026-12-19T00:00:00.000Z',
          retryReason: 'daily_quota_exhausted',
        }),
      )
      .mockRejectedValueOnce(
        new AiIntakeClientError(undefined, 'NETWORK_ERROR', 'We could not reach the AI intake service. Manual entry is still available.'),
      );

    renderPage();
    await parse('Daily quota check');
    expect(await screen.findByText('Daily AI intake quota reached')).toBeInTheDocument();
    expect(screen.getByText(/00:00 UTC/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /retry in/i })).not.toBeInTheDocument();

    // Manual analyzer remains usable during provider/quota outage.
    fireEvent.click(screen.getByRole('button', { name: /add workload/i }));
    expect(screen.getByText(/workload 01/i)).toBeInTheDocument();

    await parse('Network check');
    expect(await screen.findByText('Connection error')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try ai intake again/i })).toBeEnabled();
  });

  it('edits, removes, and confirms a reviewed workload without touching manual workloads', async () => {
    vi.mocked(parseWorkloadDescription).mockResolvedValueOnce(extraction);
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /add workload/i }));
    fireEvent.change(screen.getByLabelText('Model ID'), { target: { value: 'gpt-6.1-terra' } });
    await parse();
    await screen.findByText(/extracted workload 1/i);
    fireEvent.change(screen.getAllByLabelText('Monthly requests')[0], { target: { value: '1200' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm and add to analyzer/i }));
    expect(screen.getAllByText(/workload 0[12]/i)).toHaveLength(2);
    expect(screen.getAllByLabelText('Model ID')[0]).toHaveValue('gpt-6.1-terra');
    expect(screen.getAllByLabelText('Monthly requests')[1]).toHaveValue(1200);
  });

  it('requires explicit confirmation for unknown models and supports removing drafts', async () => {
    vi.mocked(parseWorkloadDescription).mockResolvedValueOnce({
      ...extraction,
      workloads: [{ ...extraction.workloads[0], model: 'unverified-model' }],
    });
    renderPage();
    await parse();
    await screen.findByText(/not in the verified pricing catalogue/i);
    expect(screen.getByRole('button', { name: /confirm and add/i })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('button', { name: /confirm and add/i })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: /remove draft/i }));
    expect(screen.queryByText(/extracted workload 1/i)).not.toBeInTheDocument();
  });
});

describe('AnalyzerPage manual analysis', () => {
  it('prevents duplicate cost submissions', async () => {
    vi.mocked(analyzeCost).mockReturnValueOnce(new Promise(() => undefined));
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /add workload/i }));
    const selects = screen.getAllByRole('combobox');
    fireEvent.mouseDown(selects[0]);
    fireEvent.click(await screen.findByRole('option', { name: 'OpenAI' }));
    fireEvent.mouseDown(selects[1]);
    fireEvent.click(await screen.findByRole('option', { name: 'Chat' }));
    fireEvent.mouseDown(selects[2]);
    fireEvent.click(await screen.findByRole('option', { name: 'Good enough is fine' }));
    fireEvent.change(screen.getByLabelText('Model ID'), { target: { value: 'gpt-6.3-astra' } });
    ['Monthly requests', 'Avg. input tokens / request', 'Avg. output tokens / request', 'Repeated prefix %', 'Batch-eligible %'].forEach((label) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value: '0' } }),
    );
    fireEvent.click(screen.getByRole('button', { name: /analyze 1 workload/i }));
    expect(await screen.findByRole('button', { name: /analyzing/i })).toBeDisabled();
    expect(analyzeCost).toHaveBeenCalledTimes(1);
  });
});
