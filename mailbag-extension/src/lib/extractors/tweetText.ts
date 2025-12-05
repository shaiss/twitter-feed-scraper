export function extractTweetText(tweetElement: Element): string {
  const textEl = tweetElement.querySelector('[data-testid="tweetText"]');
  return textEl ? (textEl as HTMLElement).innerText.trim() : '';
}

