import type { Tweet } from '../../types/types';
import { extractUserInfo } from './userInfo';
import { extractTweetText } from './tweetText';
import { extractTweetLink } from './tweetLink';
import { extractMetrics } from './metrics';

export function extractMainTweet(currentUrl: string): Tweet | null {
  // On a status page, the first tweet is the main one
  const tweets = document.querySelectorAll('article[data-testid="tweet"]');
  if (tweets.length === 0) return null;

  const mainTweet = tweets[0];
  const userInfo = extractUserInfo(mainTweet);
  const text = extractTweetText(mainTweet);
  const link = extractTweetLink(mainTweet, currentUrl) || currentUrl;
  const metrics = extractMetrics(mainTweet);

  return {
    text,
    name: userInfo.name,
    handle: userInfo.handle,
    link,
    metrics
  };
}

