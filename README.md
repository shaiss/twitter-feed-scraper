# Mailbag Manager - Twitter/X Thread Scraper

A Tampermonkey/Violentmonkey userscript to scrape Twitter/X mailbag threads and export questions to CSV/JSON for Google Sheets or Notion.

## Features

- **One-Click Scraping**: Extract all replies from a Twitter thread with a single click
- **Auto-Scroll**: Automatically scrolls to load all lazy-loaded replies
- **Export Options**: 
  - Export to CSV (optimized for Google Sheets)
  - Export to JSON (for Notion or programmatic use)
  - Copy CSV to clipboard
- **Data Captured**:
  - Main tweet text, author, and engagement metrics
  - All reply questions with author info and engagement
  - Direct links to each tweet/reply

## Installation

1. Install a userscript manager:
   - **Tampermonkey**: [Chrome](https://chrome.google.com/webstore/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo) | [Firefox](https://addons.mozilla.org/en-US/firefox/addon/tampermonkey/)
   - **Violentmonkey**: [Chrome](https://chrome.google.com/webstore/detail/violentmonkey/jinjaccalgkegednnccohejagnlnfdag) | [Firefox](https://addons.mozilla.org/en-US/firefox/addon/violentmonkey/)

2. Open your userscript manager dashboard

3. Create a new script and paste the contents of `mailbag-scraper.user.js`

4. Save the script

## Usage

1. Navigate to a Twitter/X thread (e.g., `https://x.com/NEARLegion/status/1995087163432816755`)

2. Look for the **📦 Mailbag Manager** panel in the top-right corner

3. Click **"Start Scraping"** - the script will:
   - Extract the main tweet
   - Auto-scroll to load all replies
   - Extract all question replies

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
- `Followers` - Follower count (for replies only)
- `Bio` - User bio/profile description (for replies only)
- `Link` - Direct link to the tweet

**See [example-output.csv](./example-output.csv) for a complete CSV example.**

### JSON Format

Perfect for developers and programmatic use! The JSON includes:
- `mainTweet`: Full details of the main mailbag post (author, text, metrics, link, timestamp)
- `replies`: Array of all reply questions (same structure as main tweet)
- `metadata`: Scraping metadata (total replies, timestamp, URL, scraper version)

**See [example-output.json](./example-output.json) for a complete JSON example with full data structure.**

## Notes

- The script filters out ads and promoted tweets automatically
- Make sure you're logged into Twitter/X for best results
- The panel is draggable - click and drag the header to move it
- Works on both `x.com` and `twitter.com` domains

## Troubleshooting

- **No replies found**: Make sure you're on a thread page (URL contains `/status/`)
- **Scraping stops early**: Twitter may rate limit. Try refreshing and scraping again
- **Panel not appearing**: Check that the userscript is enabled and matches `https://x.com/*` or `https://twitter.com/*`

