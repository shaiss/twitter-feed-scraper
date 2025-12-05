import type { Metrics } from '../../types/types';

export function extractMetric(element: Element, testId: string): string {
  const node = element.querySelector(`[data-testid="${testId}"]`);
  if (!node) return '0';
  
  // Try aria-label first (e.g., "100 replies")
  const ariaLabel = node.getAttribute('aria-label');
  if (ariaLabel) {
    const match = ariaLabel.match(/(\d+)/);
    if (match) return match[1];
  }
  
  // Fallback to text content
  const text = node.textContent?.trim() || '';
  const numMatch = text.match(/(\d+)/);
  return numMatch ? numMatch[1] : '0';
}

export function extractMetrics(tweetElement: Element): Metrics {
  return {
    replies: extractMetric(tweetElement, 'reply'),
    reposts: extractMetric(tweetElement, 'retweet'),
    likes: extractMetric(tweetElement, 'like'),
    views: extractMetric(tweetElement, 'app-text-transition-container') || '0'
  };
}

