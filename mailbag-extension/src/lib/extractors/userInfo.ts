import type { Tweet, ProfileData } from '../../types/types';

export function extractUserInfo(tweetElement: Element): { name: string; handle: string } {
  const userNameEl = tweetElement.querySelector('[data-testid="User-Name"]');
  if (!userNameEl) return { name: '', handle: '' };

  // Twitter puts the Name and Handle in separate elements inside User-Name
  const textContent = (userNameEl as HTMLElement).innerText;
  const parts = textContent.split('\n');
  
  // Filter out time/date stamps (e.g. "· 2h" or "· Dec 5")
  // The handle usually starts with @
  let name = '';
  let handle = '';
  
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith('@')) {
      handle = trimmed;
    } else if (!name && trimmed && !trimmed.includes('·')) {
      name = trimmed;
    }
  }

  // Fallback if splitting didn't work cleanly
  if (!handle) {
    const handleEl = Array.from(userNameEl.querySelectorAll('span')).find(
      el => el.textContent?.trim().startsWith('@')
    );
    if (handleEl) handle = handleEl.textContent?.trim() || '';
  }
  
  // Fallback for name
  if (!name && parts.length > 0) {
    name = parts[0];
  }
  
  return {
    name: name || '',
    handle: handle || ''
  };
}

// Extract profile data from Twitter's page state (embedded JSON)
// This is much faster and more reliable than fetching individual profiles
export function extractProfileFromPageState(handle: string): ProfileData {
  let followers = '';
  let bio = '';
  
  const handleClean = handle.replace('@', '').toLowerCase();
  
  // Twitter embeds user data in script tags as JSON
  // Look for the user's data in the page's global state
  try {
    const scriptTags = document.querySelectorAll('script');
    let foundHandle = false;
    
    console.log(`[Mailbag] Searching ${scriptTags.length} script tags for ${handleClean}...`);
    
    for (const script of scriptTags) {
      const content = script.textContent || '';
      
      // Check if this script contains the handle (case-insensitive)
      if (content.toLowerCase().includes(handleClean)) {
        foundHandle = true;
        console.log(`[Mailbag] Found handle "${handleClean}" in a script tag (${content.length} chars)`);
        
        // Try multiple patterns for Twitter's JSON structure
        // Pattern 1: "screen_name":"handle"..."followers_count":12345
        let userDataRegex = new RegExp(
          `"screen_name":"${handleClean}"[\\s\\S]{0,10000}?"followers_count":(\\d+)`,
          'i'
        );
        let match = content.match(userDataRegex);
        
        // Pattern 2: Try without screen_name, just look for user object with handle
        if (!match) {
          userDataRegex = new RegExp(
            `"${handleClean}"[\\s\\S]{0,10000}?"followers_count":(\\d+)`,
            'i'
          );
          match = content.match(userDataRegex);
        }
        
        // Pattern 3: Try looking for followers_count anywhere near the handle
        if (!match) {
          const contextMatch = content.match(
            new RegExp(`${handleClean}[\\s\\S]{0,5000}followers_count[\\s\\S]{0,500}:(\\d+)`, 'i')
          );
          if (contextMatch) match = contextMatch;
        }
        
        if (match) {
          followers = match[1];
          console.log(`[Mailbag] ✓ Found followers for ${handleClean}: ${followers}`);
          
          // Extract bio - try multiple patterns
          let bioRegex = new RegExp(
            `"screen_name":"${handleClean}"[\\s\\S]{0,10000}?"description":"([^"]*(?:\\\\.[^"]*)*)"`,
            'i'
          );
          let bioMatch = content.match(bioRegex);
          
          if (!bioMatch) {
            bioRegex = new RegExp(
              `"${handleClean}"[\\s\\S]{0,10000}?"description":"([^"]*(?:\\\\.[^"]*)*)"`,
              'i'
            );
            bioMatch = content.match(bioRegex);
          }
          
          if (bioMatch) {
            try {
              bio = JSON.parse(`"${bioMatch[1]}"`);
              console.log(`[Mailbag] ✓ Found bio for ${handleClean}`);
            } catch {
              bio = bioMatch[1];
            }
          }
          break;
        } else {
          // Debug: show a sample of the script content around the handle
          const handleIndex = content.toLowerCase().indexOf(handleClean);
          const start = Math.max(0, handleIndex - 200);
          const end = Math.min(content.length, handleIndex + 200);
          const sample = content.substring(start, end);
          console.log(`[Mailbag] Script sample around "${handleClean}":`, sample);
        }
      }
    }
    
    if (!foundHandle) {
      console.warn(`[Mailbag] Handle "${handleClean}" not found in any script tag`);
    }
  } catch (e) {
    console.warn(`[Mailbag] Error extracting profile from page state for ${handleClean}:`, e);
  }
  
  return { followers, bio };
}

