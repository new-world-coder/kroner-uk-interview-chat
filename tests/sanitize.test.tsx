import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Markdown } from '../src/components/Markdown';
import { MALICIOUS_SAMPLE } from '../src/lib/samples';

describe('safe markdown rendering', () => {
  it('strips a script tag from model output', () => {
    const { container } = render(<Markdown source={'Hello <script>window.__pwned = true</script> world'} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.innerHTML).not.toContain('__pwned');
    expect(container).toHaveTextContent('Hello world');
  });

  it('neutralises every payload in the malicious debug sample but keeps safe markup', () => {
    const { container } = render(<Markdown source={MALICIOUS_SAMPLE.content} />);
    expect(container.querySelector('script, iframe')).toBeNull();
    expect(container.querySelector('[onerror], [onclick]')).toBeNull();
    container.querySelectorAll('a').forEach((a) => {
      expect(a.getAttribute('href') ?? '').not.toMatch(/^javascript:/i);
    });
    expect(screen.getByText('Safe kbd survives').tagName).toBe('KBD');
    expect('__pwned' in window).toBe(false);
  });
});
