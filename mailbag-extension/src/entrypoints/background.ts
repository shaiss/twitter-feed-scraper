import { defineBackground } from 'wxt/utils/define-background';
import type { MessageRequest, MessageResponse, ProfileData } from '../types/types';

// Background script handles authenticated profile fetching
// Extension context has access to cookies automatically

export default defineBackground(() => {

async function fetchProfileDetails(handle: string): Promise<ProfileData> {
  const cleanHandle = handle.replace('@', '');
  const url = `https://x.com/${cleanHandle}`;

  console.log(`[Mailbag Background] Fetching profile for ${cleanHandle}...`);

  try {
    // Extension context has access to cookies automatically
    const response = await fetch(url, {
      credentials: 'include', // Critical for authentication
      headers: {
        'User-Agent': navigator.userAgent,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Referer': 'https://x.com/',
        'DNT': '1',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'same-origin',
        'Sec-Fetch-User': '?1',
        'Cache-Control': 'max-age=0'
      }
    });

    console.log(`[Mailbag Background] Response status: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const html = await response.text();
    console.log(`[Mailbag Background] HTML length: ${html.length} characters`);
    
    // Check if we got a valid page or a redirect/error page
    if (html.length < 10000) {
      console.warn(`[Mailbag Background] HTML seems too short (${html.length} chars) - might be blocked or redirected`);
    }
    
    // Check for common Twitter blocking indicators
    if (html.includes('Something went wrong') || html.includes('Try again') || html.includes('rate limit')) {
      console.warn(`[Mailbag Background] Twitter may have blocked the request for ${cleanHandle}`);
    }
    
    const result = parseProfileData(html, cleanHandle);
    console.log(`[Mailbag Background] Parsed data for ${cleanHandle}:`, result);
    
    // If no data found, log the first 500 chars of HTML for debugging
    if (!result.followers && !result.bio) {
      console.warn(`[Mailbag Background] No data found for ${cleanHandle}. HTML preview:`, html.substring(0, 500));
    }
    
    return result;
  } catch (error) {
    console.error(`[Mailbag Background] Error fetching profile for ${cleanHandle}:`, error);
    return { followers: '', bio: '' };
  }
}

function parseProfileData(html: string, handle: string): ProfileData {
  // DOMParser is not available in service workers (Manifest V3 background scripts)
  // We can only do regex-based extraction on raw HTML string
  
  let followers = '';
  let bio = '';

  // Extract from raw HTML using regex (DOMParser not available in service workers)
  // Look for JSON data embedded in script tags
  const userDataRegex = new RegExp(
    `"screen_name":"${handle}"[\\s\\S]{0,10000}?"followers_count":(\\d+)`,
    'i'
  );
  const match = html.match(userDataRegex);
  
  if (match) {
    followers = match[1];
    console.log(`[Mailbag Background] Found followers: ${followers}`);
    
    // Also extract bio
    const bioRegex = new RegExp(
      `"screen_name":"${handle}"[\\s\\S]{0,10000}?"description":"([^"]*(?:\\\\.[^"]*)*)"`,
      'i'
    );
    const bioMatch = html.match(bioRegex);
    if (bioMatch) {
      try {
        bio = JSON.parse(`"${bioMatch[1]}"`);
      } catch {
        bio = bioMatch[1];
      }
    }
  }

  return { followers, bio };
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

