export type ProgressCallback = (message: string, tweetCount: number) => void;

export async function autoScroll(
  limit?: number,
  onProgress?: ProgressCallback
): Promise<void> {
  return new Promise((resolve) => {
    let lastHeight = document.documentElement.scrollHeight;
    let stableCount = 0;
    const maxStableChecks = 3;

    const scrollInterval = setInterval(() => {
      // Check if we have enough tweets (rough estimate: 1 tweet element per reply)
      if (limit) {
        const currentTweets = document.querySelectorAll('article[data-testid="tweet"]').length;
        if (currentTweets > limit + 5) { // +5 buffer for main tweet and ads
          clearInterval(scrollInterval);
          resolve();
          return;
        }
      }

      // Scroll down
      window.scrollBy(0, window.innerHeight * 0.8);
      
      // Wait a bit for content to load
      setTimeout(() => {
        const currentHeight = document.documentElement.scrollHeight;
        const tweetCount = document.querySelectorAll('article[data-testid="tweet"]').length;
        
        // Update progress
        if (onProgress) {
          onProgress(`Scrolling... ${tweetCount} tweets found`, tweetCount);
        }
        
        if (currentHeight === lastHeight) {
          stableCount++;
          if (stableCount >= maxStableChecks) {
            clearInterval(scrollInterval);
            resolve();
          }
        } else {
          stableCount = 0;
          lastHeight = currentHeight;
        }
      }, 500);
    }, 1000);
  });
}

