import { defineContentScript } from 'wxt/utils/define-content-script';
import type { MessageResponse, ProfileData, Reply, ScrapedData } from '../types/types';
import { ControlPanel } from '../lib/ui/panel';
import { extractMainTweet } from '../lib/extractors/mainTweet';
import { extractReplies } from '../lib/extractors/replies';
import { autoScroll } from '../lib/autoScroll';
import { downloadCSV, formatCSV } from '../lib/exporters/csvExporter';
import { downloadJSON } from '../lib/exporters/jsonExporter';
import { copyCSVToClipboard } from '../lib/exporters/clipboard';

// State management
let isScraping = false;
let scrapedData: ScrapedData = {
  mainTweet: null,
  replies: []
};

let panel: ControlPanel | null = null;

// Fetch profile details via background script
async function fetchProfileDetails(handle: string): Promise<ProfileData> {
  return new Promise((resolve, reject) => {
    // Check if background script is available
    if (!chrome.runtime || !chrome.runtime.sendMessage) {
      console.error('[Mailbag] chrome.runtime.sendMessage not available');
      reject(new Error('Extension runtime not available'));
      return;
    }

    chrome.runtime.sendMessage(
      { type: 'FETCH_PROFILE', handle },
      (response: MessageResponse) => {
        if (chrome.runtime.lastError) {
          console.error('[Mailbag] Runtime error:', chrome.runtime.lastError.message);
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (!response) {
          console.error('[Mailbag] No response from background script');
          reject(new Error('No response from background script'));
          return;
        }
        if (response.success && response.data) {
          console.log(`[Mailbag] Profile data for ${handle}:`, response.data);
          resolve(response.data);
        } else {
          console.error(`[Mailbag] Profile fetch failed for ${handle}:`, response.error);
          reject(new Error(response.error || 'Failed to fetch profile'));
        }
      }
    );
  });
}

// Main scraping function
async function startScraping(limit: number | null, fetchProfiles: boolean) {
  if (isScraping) return;

  isScraping = true;
  scrapedData.replies = [];
  
  if (panel) {
    panel.setScraping(true);
    panel.updateStatus('Scraping...');
    panel.updateFeed('Initializing...');
  }

  // Extract main tweet
  const mainTweet = extractMainTweet(window.location.href);
  if (!mainTweet) {
    if (panel) {
      panel.updateStatus('Error: Could not find main tweet');
      panel.setScraping(false);
    }
    isScraping = false;
    return;
  }

  scrapedData.mainTweet = mainTweet;
  if (panel) {
    panel.updateFeed(`Captured main tweet from ${mainTweet.name}`);
  }

  // Auto-scroll to load all replies
  if (panel) {
    panel.updateStatus('Scrolling to load replies...');
  }
  
  await autoScroll(limit, (message, tweetCount) => {
    if (panel) {
      panel.updateFeed(message);
    }
  });

  // Scroll back to top
  window.scrollTo(0, 0);
  await new Promise(resolve => setTimeout(resolve, 1000));

  // Extract replies
  if (panel) {
    panel.updateStatus('Extracting replies...');
  }
  scrapedData.replies = extractReplies(window.location.href, limit);

  // Fetch Profile Details if enabled - using parallel batches
  if (fetchProfiles && scrapedData.replies.length > 0) {
    if (panel) {
      panel.updateStatus(`Fetching profiles (${scrapedData.replies.length})...`);
    }
    
    const BATCH_SIZE = 3; // Process 3-5 profiles at a time
    const batches: Reply[][] = [];
    
    // Split replies into batches
    for (let i = 0; i < scrapedData.replies.length; i += BATCH_SIZE) {
      batches.push(scrapedData.replies.slice(i, i + BATCH_SIZE));
    }
    
    let completed = 0;
    
    for (const batch of batches) {
      if (!isScraping) break; // Stop if user cancelled
      
      // Random jitter between batches (500-1500ms) to simulate real user
      const jitter = 500 + Math.random() * 1000;
      await new Promise(r => setTimeout(r, jitter));
      
      // Process batch in parallel
      const promises = batch.map(async (reply) => {
        if (panel) {
          panel.updateFeed(`Fetching ${completed + 1}/${scrapedData.replies.length}: ${reply.handle}`);
        }
        
        // Small random delay per tab (0-300ms) to stagger opens
        await new Promise(r => setTimeout(r, Math.random() * 300));
        
        try {
          const details = await fetchProfileDetails(reply.handle);
          reply.profile.followers = details.followers || '';
          reply.profile.bio = details.bio || '';
          
          if (details.followers || details.bio) {
            console.log(`[Mailbag] ✓ Scraped profile for ${reply.handle}: ${details.followers} followers`);
          } else {
            console.warn(`[Mailbag] ✗ No profile data scraped for ${reply.handle}`);
          }
        } catch (e) {
          console.error(`[Mailbag] Error scraping profile for ${reply.handle}:`, e);
        }
        
        completed++;
      });
      
      await Promise.all(promises);
    }
  }

  // Update panel with scraped data
  if (panel) {
    panel.setScrapedData(scrapedData);
    panel.updateStatus(`Found ${scrapedData.replies.length} replies`);
    panel.updateFeed('Scraping complete!');
    panel.setScraping(false);
  }

  isScraping = false;
}

function stopScraping() {
  isScraping = false;
  if (panel) {
    panel.setScraping(false);
  }
}

async function exportCSV() {
  if (scrapedData.replies.length === 0 && !scrapedData.mainTweet) {
    alert('No data to export. Please scrape first.');
    return;
  }

  try {
    await downloadCSV(scrapedData);
    if (panel) {
      panel.updateStatus('CSV exported!');
      setTimeout(() => {
        if (panel) {
          panel.updateStatus(`Found ${scrapedData.replies.length} replies`);
        }
      }, 2000);
    }
  } catch (error) {
    console.error('[Mailbag] Error exporting CSV:', error);
    alert('Failed to export CSV. Please try again.');
  }
}

async function exportJSON() {
  if (scrapedData.replies.length === 0 && !scrapedData.mainTweet) {
    alert('No data to export. Please scrape first.');
    return;
  }

  try {
    await downloadJSON(scrapedData, window.location.href);
    if (panel) {
      panel.updateStatus('JSON exported!');
      setTimeout(() => {
        if (panel) {
          panel.updateStatus(`Found ${scrapedData.replies.length} replies`);
        }
      }, 2000);
    }
  } catch (error) {
    console.error('[Mailbag] Error exporting JSON:', error);
    alert('Failed to export JSON. Please try again.');
  }
}

async function copyCSV() {
  if (scrapedData.replies.length === 0 && !scrapedData.mainTweet) {
    alert('No data to copy. Please scrape first.');
    return;
  }

  try {
    await copyCSVToClipboard(scrapedData);
    if (panel) {
      panel.updateStatus('CSV copied to clipboard!');
      setTimeout(() => {
        if (panel) {
          panel.updateStatus(`Found ${scrapedData.replies.length} replies`);
        }
      }, 2000);
    }
  } catch (error) {
    console.error('[Mailbag] Error copying CSV:', error);
    alert('Failed to copy to clipboard. Please use Export CSV instead.');
  }
}

// Initialize when page loads
function init() {
  // Wait for page to be ready
  if (typeof document === 'undefined') return; // Skip during build
  
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createPanel);
  } else {
    createPanel();
  }

  // Re-inject panel if it gets removed (e.g., on navigation)
  if (typeof MutationObserver !== 'undefined') {
    const observer = new MutationObserver(() => {
      if (!document.getElementById('mailbag-manager-panel')) {
        createPanel();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }
}

function createPanel() {
  if (typeof document === 'undefined' || !document.body) {
    if (typeof setTimeout !== 'undefined') {
      setTimeout(createPanel, 100);
    }
    return;
  }

  panel = new ControlPanel();
  panel.setCallbacks({
    onStartScraping: startScraping,
    onStopScraping: stopScraping,
    onExportCSV: exportCSV,
    onExportJSON: exportJSON,
    onCopyCSV: copyCSV
  });
}

// WXT content script wrapper
export default defineContentScript({
  matches: ['*://x.com/*', '*://twitter.com/*'],
  main() {
    init();
  }
});

