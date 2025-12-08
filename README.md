# Mailbag Manager - Twitter/X Thread Scraper

A Chrome/Firefox browser extension to scrape Twitter/X mailbag threads and export questions to CSV/JSON for Google Sheets or Notion.

## Features

- **One-Click Scraping**: Extract all replies from a Twitter thread with a single click
- **Auto-Scroll**: Automatically scrolls to load all lazy-loaded replies
- **Profile Data**: Fetches follower counts and bios (requires authentication)
- **Export Options**: 
  - Export to CSV (optimized for Google Sheets)
  - Export to JSON (for Notion or programmatic use)
  - Copy CSV to clipboard
- **Data Captured**:
  - Main tweet text, author, and engagement metrics
  - All reply questions with author info and engagement
  - User profile data (followers, bio)
  - Direct links to each tweet/reply

## Installation

### Development Setup

1. Clone this repository:
```bash
git clone <repo-url>
cd mailbag-extension
```

2. Install dependencies:
```bash
npm install
```

3. Run the dev server:
```bash
npm run dev
```

This will watch for changes and automatically build to `.output/chrome-mv3`.

4. Load the extension:
   - Open Chrome/Edge: `chrome://extensions`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the `.output/chrome-mv3` folder

The extension will automatically reload when you make changes (just refresh the Twitter page).

### Production Build (Optional)

If you want to create a production build:
```bash
npm run build
```

Then load from `.output/chrome-mv3` as described above.

## Usage

1. Navigate to a Twitter/X thread (e.g., `https://x.com/NEARLegion/status/1995087163432816755`)

2. Look for the **📦 Mailbag Manager** panel in the top-right corner

3. Click **"Start Scraping"** - the extension will:
   - Extract the main tweet
   - Auto-scroll to load all replies
   - Extract all question replies
   - Fetch profile details (if enabled)

4. Once complete, use the export buttons:
   - **Export CSV**: Downloads a CSV file ready for Google Sheets
   - **Export JSON**: Downloads a JSON file for Notion or other tools
   - **Copy CSV**: Copies CSV data to clipboard for quick pasting

## Output Formats

### CSV Format

Perfect for non-technical users! The CSV format is optimized for Google Sheets and includes the following columns:
- `Handle` - Twitter handle (e.g., @username)
- `Name` - Display name
- `Text` - Full tweet/reply text
- `Likes` - Number of likes
- `Replies` - Number of replies
- `Reposts` - Number of reposts/retweets
- `Followers` - Follower count (if profile fetching enabled)
- `Bio` - User bio/profile description (if profile fetching enabled)
- `Link` - Direct link to the tweet

**See [example-output.csv](./example-output.csv) for a complete CSV example.**

### JSON Format

Perfect for developers and programmatic use! The JSON includes:
- `mainTweet`: Full details of the main mailbag post (author, text, metrics, link, timestamp)
- `replies`: Array of all reply questions with profile data (same structure as main tweet)
- `scrapedAt`: ISO timestamp of when data was scraped
- `url`: URL of the thread
- `version`: Extension version

**See [example-output.json](./example-output.json) for a complete JSON example with full data structure.**

## Technical Details

- Built with **TypeScript** and **WXT** (WebExtension Tooling)
- Uses Chrome Extension APIs for authenticated requests
- Background script handles profile fetching with cookie access
- Content script handles UI and DOM extraction
- Follows Twitter's `data-testid` selector strategy for reliability

## Notes

- The extension requires you to be logged into Twitter/X
- Profile fetching uses authenticated requests (cookies are automatically included)
- The extension filters out ads and promoted tweets automatically
- The panel is draggable - click and drag the header to move it
- Works on both `x.com` and `twitter.com` domains

## Troubleshooting

- **No replies found**: Make sure you're on a thread page (URL contains `/status/`)
- **Scraping stops early**: Twitter may rate limit. Try refreshing and scraping again
- **Panel not appearing**: Check that the extension is enabled and reload the page
- **Profile data empty**: Make sure you're logged into Twitter and "Fetch Profile Details" is enabled

