// ==UserScript==
// @name         ThreadHarvester
// @namespace    http://tampermonkey.net/
// @version      1.7.0
// @description  Scrape Twitter/X mailbag threads and export questions to CSV/JSON
// @author       You
// @match        https://x.com/*
// @match        https://twitter.com/*
// @grant        GM_setClipboard
// @grant        GM_download
// @grant        GM_xmlhttpRequest
// @run-at       document-idle
// ==/UserScript==

(function() {
    'use strict';

    // State management
    let isScraping = false;
    let scrapingInterval = null;
    let isMinimized = false;
    let scrapedData = {
        mainTweet: null,
        replies: []
    };

    // Create floating control panel
    function createControlPanel() {
        // Remove existing panel if it exists
        const existing = document.getElementById('mailbag-manager-panel');
        if (existing) existing.remove();

        const panel = document.createElement('div');
        panel.id = 'mailbag-manager-panel';
        
        // Base styles for the panel container
        panel.style.cssText = `
            position: fixed;
            top: 80px;
            right: 20px;
            z-index: 10000;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        `;

        // Render initial content
        document.body.appendChild(panel);
        renderPanelContent(panel);

        // Make panel draggable
        // Note: Drag listeners are attached inside renderPanelContent because header is re-rendered
    }

    // Render panel content based on minimized state
    function renderPanelContent(panel) {
        if (!panel) return;

        if (isMinimized) {
            panel.innerHTML = `
                <div id="mailbag-minimized" style="
                    background: rgba(0, 0, 0, 0.85);
                    backdrop-filter: blur(12px);
                    border: 1px solid rgba(255, 255, 255, 0.2);
                    border-radius: 50%;
                    width: 48px;
                    height: 48px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.5);
                    transition: transform 0.2s;
                ">
                    <div style="font-size: 24px;">📦</div>
                </div>
            `;
            
            // Click to expand
            const minBtn = panel.querySelector('#mailbag-minimized');
            if (minBtn) {
                minBtn.addEventListener('click', () => {
                    isMinimized = false;
                    renderPanelContent(panel);
                });
                
                // Make minimized icon draggable
                makeDraggable(panel, minBtn);
            }
            
        } else {
            panel.innerHTML = `
                <div style="
                    background: rgba(0, 0, 0, 0.85);
                    backdrop-filter: blur(12px);
                    border: 1px solid rgba(255, 255, 255, 0.2);
                    border-radius: 16px;
                    padding: 16px;
                    min-width: 280px;
                    box-shadow: 0 8px 32px rgba(0,0,0,0.5);
                    color: #e7e9ea;
                ">
                    <!-- Header -->
                    <div id="mailbag-header" style="
                        display: flex; 
                        align-items: center; 
                        justify-content: space-between; 
                        margin-bottom: 16px; 
                        cursor: move;
                        padding-bottom: 8px;
                        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
                    ">
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <span style="font-weight: 700; font-size: 16px;">📦 ThreadHarvester</span>
                            <span style="color: #71767a; font-size: 11px; margin-top: 2px;">v1.7.0</span>
                        </div>
                        <div style="display: flex; gap: 8px;">
                            <button id="mailbag-minimize-btn" style="
                                background: transparent; 
                                border: none; 
                                color: #71767a; 
                                cursor: pointer; 
                                padding: 4px;
                                font-size: 18px;
                                line-height: 1;
                            ">−</button>
                        </div>
                    </div>

                    <!-- Status -->
                    <div id="mailbag-status" style="
                        background: rgba(29, 155, 240, 0.1);
                        color: #1d9bf0;
                        font-size: 13px;
                        margin-bottom: 8px;
                        padding: 8px 12px;
                        border-radius: 8px;
                        text-align: center;
                        font-weight: 500;
                        white-space: nowrap;
                        overflow: hidden;
                        text-overflow: ellipsis;
                    ">
                        Ready to scrape
                    </div>

                    <!-- Live Feed / Last Action -->
                    <div id="mailbag-feed" style="
                        font-size: 11px;
                        color: #71767a;
                        margin-bottom: 16px;
                        min-height: 16px;
                        padding: 0 4px;
                        white-space: nowrap;
                        overflow: hidden;
                        text-overflow: ellipsis;
                        text-align: center;
                    "></div>
                    
                    <!-- Options -->
                    <div style="margin-bottom: 16px; padding: 0 4px;">
                        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
                            <label style="color: #e7e9ea; font-size: 14px; font-weight: 500;">Max Posts</label>
                            <input type="number" id="mailbag-limit-input" placeholder="All" style="
                                width: 70px;
                                background: rgba(255, 255, 255, 0.1);
                                border: 1px solid rgba(255, 255, 255, 0.1);
                                border-radius: 6px;
                                color: white;
                                padding: 6px 8px;
                                font-size: 13px;
                                text-align: center;
                                outline: none;
                            ">
                        </div>
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <input type="checkbox" id="mailbag-fetch-profiles" checked style="
                                width: 16px; 
                                height: 16px; 
                                cursor: pointer;
                                accent-color: #1d9bf0;
                            ">
                            <label for="mailbag-fetch-profiles" style="color: #e7e9ea; font-size: 14px; cursor: pointer; user-select: none;">Fetch Profile Details (Fixed!)</label>
                        </div>
                    </div>

                    <!-- Actions -->
                    <div style="display: flex; flex-direction: column; gap: 10px;">
                        <button id="mailbag-start-btn" class="mailbag-btn primary">Start Scraping</button>
                        <button id="mailbag-stop-btn" class="mailbag-btn danger" style="display: none;">Stop Scraping</button>
                        
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                            <button id="mailbag-export-csv" class="mailbag-btn secondary disabled">Export CSV</button>
                            <button id="mailbag-export-json" class="mailbag-btn secondary disabled">Export JSON</button>
                        </div>
                        
                        <button id="mailbag-copy-csv" class="mailbag-btn outline disabled">Copy CSV</button>
                    </div>
                </div>
                
                <style>
                    .mailbag-btn {
                        border: none;
                        border-radius: 9999px;
                        padding: 10px 16px;
                        cursor: pointer;
                        font-weight: 700;
                        font-size: 14px;
                        transition: all 0.2s;
                        width: 100%;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                    }
                    
                    .mailbag-btn.primary {
                        background: #e7e9ea;
                        color: #0f1419;
                    }
                    .mailbag-btn.primary:hover {
                        background: #d7dbdc;
                    }
                    
                    .mailbag-btn.danger {
                        background: #f4212e;
                        color: white;
                    }
                    .mailbag-btn.danger:hover {
                        background: #dc1e29;
                    }

                    .mailbag-btn.secondary {
                        background: rgba(255, 255, 255, 0.1);
                        color: #e7e9ea;
                    }
                    .mailbag-btn.secondary:hover {
                        background: rgba(255, 255, 255, 0.2);
                    }

                    .mailbag-btn.outline {
                        background: transparent;
                        border: 1px solid rgba(255, 255, 255, 0.3);
                        color: #e7e9ea;
                    }
                    .mailbag-btn.outline:hover {
                        background: rgba(255, 255, 255, 0.1);
                    }

                    .mailbag-btn.disabled {
                        opacity: 0.5;
                        pointer-events: none;
                    }
                </style>
            `;

            // Re-attach event listeners
            const minBtn = document.getElementById('mailbag-minimize-btn');
            if (minBtn) {
                minBtn.addEventListener('click', () => {
                    isMinimized = true;
                    renderPanelContent(panel);
                });
            }
            
            const startBtn = document.getElementById('mailbag-start-btn');
            if (startBtn) startBtn.addEventListener('click', startScraping);
            
            const stopBtn = document.getElementById('mailbag-stop-btn');
            if (stopBtn) stopBtn.addEventListener('click', stopScraping);
            
            const exportCsvBtn = document.getElementById('mailbag-export-csv');
            if (exportCsvBtn) exportCsvBtn.addEventListener('click', exportCSV);
            
            const exportJsonBtn = document.getElementById('mailbag-export-json');
            if (exportJsonBtn) exportJsonBtn.addEventListener('click', exportJSON);
            
            const copyCsvBtn = document.getElementById('mailbag-copy-csv');
            if (copyCsvBtn) copyCsvBtn.addEventListener('click', copyCSV);
            
            // Make drag target the new header
            const header = document.getElementById('mailbag-header');
            if (header) {
                makeDraggable(panel, header);
            }
            
            // Enable buttons if data exists
            if (scrapedData.replies.length > 0 || scrapedData.mainTweet) {
                enableExportButtons();
            }
        }
    }

    // Make panel draggable
    function makeDraggable(element, handle) {
        const dragHandle = handle || element;
        if (!dragHandle) return; // Safety check

        let isDragging = false;
        let currentX, currentY, initialX, initialY;

        dragHandle.addEventListener('mousedown', dragStart);
        document.addEventListener('mousemove', drag);
        document.addEventListener('mouseup', dragEnd);

        function dragStart(e) {
            // Don't drag if clicking buttons/inputs inside header
            if (e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT') return;
            
            initialX = e.clientX - element.offsetLeft;
            initialY = e.clientY - element.offsetTop;
            isDragging = true;
        }

        function drag(e) {
            if (!isDragging) return;
            e.preventDefault();
            currentX = e.clientX - initialX;
            currentY = e.clientY - initialY;
            element.style.left = currentX + 'px';
            element.style.top = currentY + 'px';
            element.style.right = 'auto';
        }

        function dragEnd() {
            isDragging = false;
        }
    }

    // Update status display
    function updateStatus(message) {
        const statusEl = document.getElementById('mailbag-status');
        if (statusEl) {
            statusEl.textContent = message;
        }
    }

    // Update feed display
    function updateFeed(message) {
        const feedEl = document.getElementById('mailbag-feed');
        if (feedEl) {
            feedEl.textContent = message;
            feedEl.title = message; // Tooltip for full text
        }
    }
    
    function enableExportButtons() {
        const btns = document.querySelectorAll('.mailbag-btn.disabled');
        btns.forEach(btn => {
            btn.classList.remove('disabled');
            btn.style.pointerEvents = 'auto';
            btn.style.opacity = '1';
        });
    }

    // Extract metric from tweet element
    function extractMetric(element, testId) {
        const node = element.querySelector(`[data-testid="${testId}"]`);
        if (!node) return '0';
        
        // Try aria-label first (e.g., "100 replies")
        const ariaLabel = node.getAttribute('aria-label');
        if (ariaLabel) {
            const match = ariaLabel.match(/(\d+)/);
            if (match) return match[1];
        }
        
        // Fallback to text content
        const text = node.textContent.trim();
        const numMatch = text.match(/(\d+)/);
        return numMatch ? numMatch[1] : '0';
    }

    // Extract user info from tweet element
    function extractUserInfo(tweetElement) {
        const userNameEl = tweetElement.querySelector('[data-testid="User-Name"]');
        if (!userNameEl) return { name: '', handle: '' };

        // Twitter puts the Name and Handle in separate elements inside User-Name
        // We need to be more specific than just splitting by newline
        
        // The structure is usually:
        // <div data-testid="User-Name">
        //   <div>... <span>Name</span> ...</div>
        //   <div>... <span>@Handle</span> ...</div>
        // </div>
        
        const textContent = userNameEl.innerText; // Use innerText to preserve visual line breaks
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
            // Try to find element containing @
            const handleEl = Array.from(userNameEl.querySelectorAll('span')).find(el => el.textContent.trim().startsWith('@'));
            if (handleEl) handle = handleEl.textContent.trim();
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

    // Extract tweet text
    function extractTweetText(tweetElement) {
        const textEl = tweetElement.querySelector('[data-testid="tweetText"]');
        return textEl ? textEl.innerText.trim() : '';
    }

    // Extract tweet link
    function extractTweetLink(tweetElement) {
        // Look for time element which contains the link
        const timeEl = tweetElement.querySelector('time');
        if (timeEl) {
            const linkEl = timeEl.closest('a');
            if (linkEl && linkEl.href) {
                return linkEl.href;
            }
        }
        
        // Fallback: construct from current URL if we're on a thread page
        const currentUrl = window.location.href;
        if (currentUrl.includes('/status/')) {
            return currentUrl;
        }
        
        return '';
    }

    // Check if element is an ad/promoted tweet
    function isAdOrPromoted(tweetElement) {
        const text = tweetElement.textContent.toLowerCase();
        return text.includes('promoted') || 
               text.includes('ad') || 
               tweetElement.querySelector('[data-testid="placementTracking"]') !== null;
    }

    // Background Fetch Profile Details
    async function fetchProfileDetails(handle) {
        if (!handle) return { followers: '', bio: '' };
        
        const cleanHandle = handle.replace('@', '');
        const url = `https://x.com/${cleanHandle}`;

        return new Promise((resolve) => {
            GM_xmlhttpRequest({
                method: "GET",
                url: url,
                headers: {
                    "User-Agent": navigator.userAgent,
                    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
                    "Accept-Language": "en-US,en;q=0.5",
                    "Accept-Encoding": "gzip, deflate, br",
                    "Referer": "https://x.com/",
                    "DNT": "1",
                    "Connection": "keep-alive",
                    "Upgrade-Insecure-Requests": "1",
                    "Sec-Fetch-Dest": "document",
                    "Sec-Fetch-Mode": "navigate",
                    "Sec-Fetch-Site": "same-origin",
                    "Sec-Fetch-User": "?1",
                    "Cache-Control": "max-age=0"
                },
                onload: function(response) {
                    console.log(`[Mailbag] Fetching profile for ${cleanHandle}, status: ${response.status}`);
                    
                    const parser = new DOMParser();
                    const doc = parser.parseFromString(response.responseText, "text/html");
                    
                    let followers = '';
                    let bio = '';

                    // Debug: Check if we got the actual page or a redirect
                    const title = doc.querySelector('title');
                    console.log(`[Mailbag] Page title: ${title ? title.textContent : 'NO TITLE'}`);

                    // Strategy 1: Extract from JSON blob (Most reliable for exact follower count)
                    // Twitter embeds user data in <script> tags as JSON
                    
                    // First, try to find any script tags with JSON data
                    const scripts = doc.querySelectorAll('script');
                    let foundDataInScript = false;
                    
                    for (const script of scripts) {
                        const scriptContent = script.textContent || '';
                        
                        // Look for followers_count in ANY script tag
                        if (scriptContent.includes('followers_count')) {
                            console.log(`[Mailbag] Found 'followers_count' in a script tag for ${cleanHandle}`);
                            
                            // Try to extract the user's specific data
                            // Pattern: look for the user object with both screen_name and followers_count
                            const userDataRegex = new RegExp(`"screen_name":"${cleanHandle}"[\\s\\S]{0,3000}?"followers_count":(\\d+)`, 'i');
                            const match = scriptContent.match(userDataRegex);
                            
                            if (match) {
                                followers = match[1];
                                console.log(`[Mailbag] ✓ JSON: Found followers for ${cleanHandle}: ${followers}`);
                                foundDataInScript = true;
                                
                                // Also extract bio from same script
                                const bioRegex = new RegExp(`"screen_name":"${cleanHandle}"[\\s\\S]{0,3000}?"description":"([^"]*(?:\\\\.[^"]*)*)"`, 'i');
                                const bioMatch = scriptContent.match(bioRegex);
                                if (bioMatch) {
                                    try {
                                        bio = JSON.parse(`"${bioMatch[1]}"`);
                                        console.log(`[Mailbag] ✓ JSON: Found bio for ${cleanHandle}: ${bio.substring(0, 50)}...`);
                                    } catch(e) {
                                        bio = bioMatch[1];
                                        console.log(`[Mailbag] ✓ JSON: Found bio (unparsed) for ${cleanHandle}`);
                                    }
                                }
                                break;
                            }
                        }
                    }

                    if (!foundDataInScript) {
                        console.warn(`[Mailbag] No followers_count found in any script tags for ${cleanHandle}`);
                    }

                    // Strategy 2: DOM Parsing for Follower Count
                    if (!followers) {
                        console.log(`[Mailbag] Trying DOM extraction for ${cleanHandle}...`);
                        const followerLinks = doc.querySelectorAll('a[href*="/followers"], a[href*="/verified_followers"]');
                        console.log(`[Mailbag] Found ${followerLinks.length} follower links in DOM`);
                        
                        for (const link of followerLinks) {
                            const linkHref = link.getAttribute('href') || '';
                            if (linkHref.includes(`/${cleanHandle}/`)) {
                                const allSpans = link.querySelectorAll('span');
                                console.log(`[Mailbag] Found follower link with ${allSpans.length} spans`);
                                
                                for (const span of allSpans) {
                                    const text = span.textContent.trim();
                                    const numMatch = text.match(/^[\d,\.]+[KMB]?$/);
                                    if (numMatch) {
                                        followers = numMatch[0].replace(/,/g, '');
                                        console.log(`[Mailbag] ✓ DOM: Found followers for ${cleanHandle}: ${followers}`);
                                        break;
                                    }
                                }
                                if (followers) break;
                            }
                        }
                    }

                    // Strategy 3: DOM Parsing for Bio using data-testid
                    if (!bio) {
                        const bioDiv = doc.querySelector('[data-testid="UserDescription"]');
                        if (bioDiv) {
                            bio = bioDiv.textContent.trim();
                            console.log(`[Mailbag] ✓ DOM: Found bio via data-testid for ${cleanHandle}: ${bio.substring(0, 50)}...`);
                        } else {
                            console.log(`[Mailbag] No UserDescription testid found in DOM for ${cleanHandle}`);
                        }
                    }

                    // Strategy 4: Meta tags fallback
                    if (!bio) {
                        const bioMeta = doc.querySelector('meta[property="og:description"]');
                        if (bioMeta && bioMeta.content) {
                            bio = bioMeta.content;
                            console.log(`[Mailbag] ✓ META: Found bio for ${cleanHandle}: ${bio.substring(0, 50)}...`);
                        } else {
                            console.log(`[Mailbag] No og:description meta tag found for ${cleanHandle}`);
                        }
                    }

                    // Final debug
                    if (!followers && !bio) {
                        console.error(`[Mailbag] ✗ FAILED to extract ANY data for ${cleanHandle}`);
                        // Log a sample of what we got
                        console.log(`[Mailbag] Response length: ${response.responseText.length} chars`);
                        console.log(`[Mailbag] Has scripts: ${scripts.length}`);
                        console.log(`[Mailbag] First 500 chars:`, response.responseText.substring(0, 500));
                    }
                    
                    resolve({
                        followers: followers,
                        bio: bio
                    });
                },
                onerror: function(err) {
                    console.error(`[Mailbag] ✗ Network error fetching ${cleanHandle}:`, err);
                    resolve({ followers: '', bio: '' });
                }
            });
        });
    }

    // Extract main tweet data
    function extractMainTweet() {
        // On a status page, the first tweet is the main one
        const tweets = document.querySelectorAll('article[data-testid="tweet"]');
        if (tweets.length === 0) return null;

        const mainTweet = tweets[0];
        const userInfo = extractUserInfo(mainTweet);

        updateFeed(`Captured main tweet from ${userInfo.name}`);

        return {
            text: extractTweetText(mainTweet),
            name: userInfo.name,
            handle: userInfo.handle,
            link: extractTweetLink(mainTweet) || window.location.href,
            metrics: {
                replies: extractMetric(mainTweet, 'reply'),
                reposts: extractMetric(mainTweet, 'retweet'),
                likes: extractMetric(mainTweet, 'like'),
                views: extractMetric(mainTweet, 'app-text-transition-container') || '0'
            }
        };
    }

    // Extract all replies
    function extractReplies(limit) {
        const tweets = document.querySelectorAll('article[data-testid="tweet"]');
        const replies = [];
        let count = 0;

        // Skip first tweet (main tweet)
        for (let i = 1; i < tweets.length; i++) {
            if (limit && count >= limit) break;

            const tweet = tweets[i];
            
            // Skip ads/promoted tweets
            if (isAdOrPromoted(tweet)) continue;

            const userInfo = extractUserInfo(tweet);
            const text = extractTweetText(tweet);
            const link = extractTweetLink(tweet);

            // Only include if it has text (not just media)
            if (text.trim()) {
                replies.push({
                    text: text,
                    name: userInfo.name,
                    handle: userInfo.handle,
                    link: link,
                    metrics: {
                        likes: extractMetric(tweet, 'like'),
                        replies: extractMetric(tweet, 'reply'),
                        reposts: extractMetric(tweet, 'retweet')
                    },
                    profile: {
                        followers: '', // Populated later if enabled
                        bio: ''
                    }
                });
                count++;
                
                // Update feed occasionally to show progress but not spam layout
                if (count % 5 === 0 || count === 1) {
                    updateFeed(`Found reply from ${userInfo.handle}`);
                }
            }
        }

        return replies;
    }

    // Auto-scroll to load more tweets
    async function autoScroll(limit) {
        return new Promise((resolve) => {
            let lastHeight = document.documentElement.scrollHeight;
            let stableCount = 0;
            const maxStableChecks = 3;

            const scrollInterval = setInterval(() => {
                // Check if we have enough tweets (rough estimate: 1 tweet element per reply)
                // This is an optimization to stop early if we hit the limit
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
                    
                    // Update feed to show movement
                    updateFeed(`Scrolling... ${document.querySelectorAll('article[data-testid="tweet"]').length} tweets found`);
                    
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

    // Main scraping function
    async function startScraping() {
        if (isScraping) return;

        const limitInput = document.getElementById('mailbag-limit-input');
        const limit = limitInput && limitInput.value ? parseInt(limitInput.value) : null;
        const fetchProfilesInput = document.getElementById('mailbag-fetch-profiles');
        const fetchProfiles = fetchProfilesInput ? fetchProfilesInput.checked : true;

        isScraping = true;
        scrapedData.replies = [];
        
        // Update UI
        document.getElementById('mailbag-start-btn').style.display = 'none';
        document.getElementById('mailbag-stop-btn').style.display = 'flex'; // Flex for centering
        updateStatus('Scraping...');
        updateFeed('Initializing...');

        // Extract main tweet
        scrapedData.mainTweet = extractMainTweet();
        if (!scrapedData.mainTweet) {
            updateStatus('Error: Could not find main tweet');
            stopScraping();
            return;
        }

        // Auto-scroll to load all replies
        updateStatus('Scrolling to load replies...');
        await autoScroll(limit);

        // Scroll back to top
        window.scrollTo(0, 0);
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Extract replies
        updateStatus('Extracting replies...');
        scrapedData.replies = extractReplies(limit);

        // Fetch Profile Details if enabled
        // Using proper browser headers to bypass Twitter's detection
        if (fetchProfiles) {
             updateStatus(`Fetching profiles (${scrapedData.replies.length})...`);
             
             for (let i = 0; i < scrapedData.replies.length; i++) {
                 if (!isScraping) break; // Stop if user cancelled
                 
                 const reply = scrapedData.replies[i];
                 updateFeed(`Fetching ${i + 1}/${scrapedData.replies.length}: ${reply.handle}`);
                 
                 // 1s delay to be polite and avoid rate limits
                 await new Promise(r => setTimeout(r, 1000));
                 
                 try {
                     const details = await fetchProfileDetails(reply.handle);
                     reply.profile.followers = details.followers;
                     reply.profile.bio = details.bio;
                 } catch (e) {
                     console.error('[Mailbag] Error fetching profile', reply.handle, e);
                 }
             }
        }

        // Enable export buttons
        enableExportButtons();

        updateStatus(`Found ${scrapedData.replies.length} replies`);
        updateFeed('Scraping complete!');
        stopScraping();
    }

    // Stop scraping
    function stopScraping() {
        isScraping = false;
        if (scrapingInterval) {
            clearInterval(scrapingInterval);
            scrapingInterval = null;
        }
        
        const startBtn = document.getElementById('mailbag-start-btn');
        const stopBtn = document.getElementById('mailbag-stop-btn');
        
        if (startBtn) startBtn.style.display = 'flex';
        if (stopBtn) stopBtn.style.display = 'none';
    }

    // Format data as CSV
    function formatCSV() {
        const rows = [];
        
        // Header
        rows.push(['Handle', 'Name', 'Text', 'Likes', 'Replies', 'Reposts', 'Followers', 'Bio', 'Link'].join(','));
        
        // Main tweet
        if (scrapedData.mainTweet) {
            const m = scrapedData.mainTweet;
            rows.push([
                escapeCSV(m.handle),
                escapeCSV(m.name),
                escapeCSV(m.text),
                m.metrics.likes,
                m.metrics.replies,
                m.metrics.reposts,
                '', // Followers not fetched for main tweet usually, or could add logic
                '', // Bio
                escapeCSV(m.link)
            ].join(','));
        }
        
        // Replies
        scrapedData.replies.forEach(reply => {
            rows.push([
                escapeCSV(reply.handle),
                escapeCSV(reply.name),
                escapeCSV(reply.text),
                reply.metrics.likes,
                reply.metrics.replies,
                reply.metrics.reposts,
                reply.profile.followers,
                escapeCSV(reply.profile.bio),
                escapeCSV(reply.link)
            ].join(','));
        });
        
        return rows.join('\n');
    }

    // Escape CSV values
    function escapeCSV(value) {
        if (value === null || value === undefined) return '';
        const str = String(value);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    }

    // Format data as JSON
    function formatJSON() {
        return JSON.stringify({
            mainTweet: scrapedData.mainTweet,
            replies: scrapedData.replies,
            scrapedAt: new Date().toISOString(),
            url: window.location.href
        }, null, 2);
    }

    // Export CSV
    function exportCSV() {
        if (scrapedData.replies.length === 0 && !scrapedData.mainTweet) {
            alert('No data to export. Please scrape first.');
            return;
        }

        const csv = formatCSV();
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `mailbag-${Date.now()}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    }

    // Export JSON
    function exportJSON() {
        if (scrapedData.replies.length === 0 && !scrapedData.mainTweet) {
            alert('No data to export. Please scrape first.');
            return;
        }

        const json = formatJSON();
        const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `mailbag-${Date.now()}.json`;
        link.click();
        URL.revokeObjectURL(url);
    }

    // Copy CSV to clipboard
    function copyCSV() {
        if (scrapedData.replies.length === 0 && !scrapedData.mainTweet) {
            alert('No data to copy. Please scrape first.');
            return;
        }

        const csv = formatCSV();
        navigator.clipboard.writeText(csv).then(() => {
            updateStatus('CSV copied to clipboard!');
            setTimeout(() => {
                if (scrapedData.replies.length > 0 || scrapedData.mainTweet) {
                    updateStatus(`Found ${scrapedData.replies.length} replies`);
                } else {
                    updateStatus('Ready to scrape');
                }
            }, 2000);
        }).catch(err => {
            console.error('Failed to copy:', err);
            alert('Failed to copy to clipboard. Please use Export CSV instead.');
        });
    }

    // Initialize when page loads
    function init() {
        // Wait for page to be ready
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', createControlPanel);
        } else {
            createControlPanel();
        }

        // Re-inject panel if it gets removed (e.g., on navigation)
        const observer = new MutationObserver(() => {
            if (!document.getElementById('mailbag-manager-panel')) {
                createControlPanel();
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    // Start initialization
    init();
})();
