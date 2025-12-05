import { defineBackground } from 'wxt/utils/define-background';
import type { MessageRequest, MessageResponse, ProfileData } from '../types/types';

// Background script handles profile fetching by opening profile pages in background tabs
export default defineBackground(() => {

async function fetchProfileDetails(handle: string): Promise<ProfileData> {
  const cleanHandle = handle.replace('@', '');
  const url = `https://x.com/${cleanHandle}`;

  console.log(`[Mailbag Background] Opening profile in background tab: ${cleanHandle}`);

  return new Promise((resolve) => {
    // Create a new tab in the background
    chrome.tabs.create({ url, active: false }, (tab) => {
      if (!tab.id) {
        console.error('[Mailbag Background] Failed to create tab');
        resolve({ followers: '', bio: '' });
        return;
      }

      const tabId = tab.id;

      // Wait for the tab to finish loading
      const listener = (updatedTabId: number, changeInfo: chrome.tabs.TabChangeInfo) => {
        if (updatedTabId === tabId && changeInfo.status === 'complete') {
          chrome.tabs.onUpdated.removeListener(listener);

          // Execute script in the tab to extract profile data
          chrome.scripting.executeScript({
            target: { tabId },
            func: () => {
              // This function runs in the context of the profile page
              let followers = '';
              let bio = '';

              // Extract follower count from the profile page
              const followerLinks = document.querySelectorAll('a[href*="/followers"], a[href*="/verified_followers"]');
              for (const link of followerLinks) {
                const spans = link.querySelectorAll('span');
                for (const span of spans) {
                  const text = (span as HTMLElement).textContent?.trim() || '';
                  if (/^[\d,\.]+[KMB]?$/.test(text)) {
                    followers = text.replace(/,/g, '');
                    break;
                  }
                }
                if (followers) break;
              }

              // Extract bio - try multiple methods
              let bioEl = document.querySelector('[data-testid="UserDescription"]');
              if (bioEl) {
                bio = (bioEl as HTMLElement).textContent?.trim() || '';
              }
              
              // Fallback: try meta tag
              if (!bio) {
                const metaBio = document.querySelector('meta[property="og:description"]');
                if (metaBio) {
                  bio = metaBio.getAttribute('content') || '';
                }
              }
              
              // Fallback: try any element with bio/description text
              if (!bio) {
                const allDivs = document.querySelectorAll('div[dir="auto"]');
                for (const div of allDivs) {
                  const text = (div as HTMLElement).textContent?.trim() || '';
                  if (text.length > 20 && text.length < 500 && !text.includes('Following') && !text.includes('Followers')) {
                    bio = text;
                    break;
                  }
                }
              }

              return { followers, bio };
            }
          }).then((results) => {
            // Close the background tab
            chrome.tabs.remove(tabId);

            if (results && results[0] && results[0].result) {
              console.log(`[Mailbag Background] ✓ Scraped profile for ${cleanHandle}:`, results[0].result);
              resolve(results[0].result as ProfileData);
            } else {
              console.warn(`[Mailbag Background] ✗ No data extracted for ${cleanHandle}`);
              resolve({ followers: '', bio: '' });
            }
          }).catch((error) => {
            console.error(`[Mailbag Background] Error executing script for ${cleanHandle}:`, error);
            chrome.tabs.remove(tabId);
            resolve({ followers: '', bio: '' });
          });
        }
      };

      chrome.tabs.onUpdated.addListener(listener);

      // Timeout after 15 seconds (increased for slow-loading profiles)
      setTimeout(() => {
        chrome.tabs.onUpdated.removeListener(listener);
        chrome.tabs.remove(tabId);
        console.warn(`[Mailbag Background] Timeout fetching ${cleanHandle}`);
        resolve({ followers: '', bio: '' });
      }, 15000);
    });
  });
}

  // Message handler for profile fetching requests
  chrome.runtime.onMessage.addListener(
    (request: MessageRequest, sender, sendResponse: (response: MessageResponse) => void) => {
      console.log('[Mailbag Background] Received message:', request);
      
      if (request.type === 'FETCH_PROFILE') {
        // Handle async response
        fetchProfileDetails(request.handle).then((data) => {
          console.log('[Mailbag Background] Sending success response:', data);
          sendResponse({ success: true, data });
        }).catch((error) => {
          console.error('[Mailbag Background] Error in fetchProfileDetails:', error);
          sendResponse({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
        });
        return true; // Indicates we will send a response asynchronously
      }
      return false;
    }
  );
  
  console.log('[Mailbag Background] Message listener registered');
});

