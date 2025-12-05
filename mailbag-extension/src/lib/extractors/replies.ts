import type { Reply } from '../../types/types';
import { extractUserInfo } from './userInfo';
import { extractTweetText } from './tweetText';
import { extractTweetLink } from './tweetLink';
import { extractMetrics } from './metrics';

export function isAdOrPromoted(tweetElement: Element): boolean {
  const text = tweetElement.textContent?.toLowerCase() || '';
  return text.includes('promoted') || 
         text.includes('ad') || 
         tweetElement.querySelector('[data-testid="placementTracking"]') !== null;
}

export function extractReplies(currentUrl: string, limit?: number): Reply[] {
  const tweets = document.querySelectorAll('article[data-testid="tweet"]');
  const replies: Reply[] = [];
  let count = 0;

  // Skip first tweet (main tweet)
  for (let i = 1; i < tweets.length; i++) {
    if (limit && count >= limit) break;

    const tweet = tweets[i];
    
    // Skip ads/promoted tweets
    if (isAdOrPromoted(tweet)) continue;

    const userInfo = extractUserInfo(tweet);
    const text = extractTweetText(tweet);
    const link = extractTweetLink(tweet, currentUrl);

    // Only include if it has text (not just media)
    if (text.trim()) {
      const metrics = extractMetrics(tweet);
      replies.push({
        text,
        name: userInfo.name,
        handle: userInfo.handle,
        link,
        metrics: {
          likes: metrics.likes,
          replies: metrics.replies,
          reposts: metrics.reposts
        },
        profile: {
          followers: '', // Populated later if enabled
          bio: ''
        }
      });
      count++;
    }
  }

  return replies;
}

