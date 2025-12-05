export function extractTweetLink(tweetElement: Element, currentUrl: string): string {
  // Look for time element which contains the link
  const timeEl = tweetElement.querySelector('time');
  if (timeEl) {
    const linkEl = timeEl.closest('a');
    if (linkEl && (linkEl as HTMLAnchorElement).href) {
      return (linkEl as HTMLAnchorElement).href;
    }
  }
  
  // Fallback: construct from current URL if we're on a thread page
  if (currentUrl.includes('/status/')) {
    return currentUrl;
  }
  
  return '';
}

