import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { MarketingLayout } from './MarketingLayout';

afterEach(() => {
  cleanup();
});

function renderLayout(initialPath = '/') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route element={<MarketingLayout />}>
          <Route path="/" element={<div>Landing content</div>} />
          <Route path="/analyze" element={<div>Analyzer content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('MarketingLayout navigation', () => {
  it('opens and closes the mobile navigation drawer via buttons, escape key, backdrop, and link selection', async () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 390 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 844 });
    window.dispatchEvent(new Event('resize'));

    renderLayout('/');
    const openButton = screen.getByRole('button', { name: 'Open navigation' });
    expect(openButton).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(openButton);
    expect(openButton).toHaveAttribute('aria-expanded', 'true');
    const nav = screen.getByRole('navigation', { name: 'Mobile navigation' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'How it works' })).toHaveAttribute('href', '/#how-it-works');

    // Close with the close button.
    fireEvent.click(screen.getByRole('button', { name: 'Close navigation' }));
    expect(openButton).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() =>
      expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).not.toBeInTheDocument(),
    );

    // Reopen and close with Escape key for keyboard accessibility.
    fireEvent.click(openButton);
    const presentation = screen.getByRole('presentation');
    fireEvent.keyDown(presentation, { key: 'Escape' });
    expect(openButton).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() =>
      expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).not.toBeInTheDocument(),
    );

    // Reopen and close via backdrop click.
    fireEvent.click(openButton);
    const backdrop = document.querySelector('.MuiBackdrop-root');
    expect(backdrop).not.toBeNull();
    fireEvent.click(backdrop!);
    expect(openButton).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() =>
      expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).not.toBeInTheDocument(),
    );

    // Reopen and navigate to /analyze, verifying drawer closes on link selection.
    fireEvent.click(openButton);
    const analyzeLinks = screen.getAllByRole('link', { name: 'Analyze your spend' });
    fireEvent.click(analyzeLinks[analyzeLinks.length - 1]);
    expect(screen.getByText('Analyzer content')).toBeInTheDocument();
    expect(openButton).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() =>
      expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).not.toBeInTheDocument(),
    );
  });

  it('preserves desktop navigation links at tablet/desktop widths', () => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 768 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 1024 });
    window.dispatchEvent(new Event('resize'));

    renderLayout('/');
    expect(screen.getByRole('link', { name: 'How it works' })).toHaveAttribute('href', '/#how-it-works');
    expect(screen.getByRole('link', { name: 'Analyze your spend' })).toHaveAttribute('href', '/analyze');
  });
});
