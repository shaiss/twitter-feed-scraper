# Mailbag Manager 📦

**A powerful tool to scrape Twitter/X mailbag threads and export questions to CSV or JSON.**

![Version](https://img.shields.io/badge/version-2.0.0-blue) ![License](https://img.shields.io/badge/license-ISC-green)

## What is this?

Mailbag Manager helps content creators and social media managers easily collect questions from "Mailbag" threads on X (formerly Twitter). Instead of copy-pasting manually, this tool scrapes the entire thread, captures user details, and exports everything into a clean spreadsheet format.

## ✨ Features

- **One-Click Scraping**: Extract all replies from a thread automatically.
- **Smart Auto-Scroll**: Handles Twitter's "lazy loading" to ensure no reply is missed.
- **Data Export**:
  - **CSV**: Formatted for Google Sheets/Excel.
  - **JSON**: Rich data for Notion or developers.
  - **Clipboard**: Quick copy-paste.
- **Rich Data**: Captures text, handle, name, likes, replies, reposts, and direct links.
- **Profile Fetching**: Optionally fetches follower counts and bios (requires login).

---

## 🚀 How to Use

### Option 1: Userscript (Easiest / v1.7)
If you use a userscript manager like **Tampermonkey** or **Violentmonkey**:
1.  Ensure you have the Tampermonkey extension installed.
2.  Click to install the script: [**mailbag-scraper.user.js**](./mailbag-scraper.user.js).
3.  Go to any Twitter thread, and you'll see the **📦 Mailbag Manager** panel.

### Option 2: Browser Extension (Advanced / v2.0)
The browser extension is the modern, more robust version of the tool (v2.0+). Currently, you must build it from source to use it.

1.  **Download** or **Clone** this repository.
2.  Follow the **[Developer Guide](#-developer-guide)** below to build the extension.
3.  Load the generated folder into Chrome via "Load Unpacked".

---

## 📖 User Guide

1.  **Navigate to a Thread**: Go to any Twitter/X thread (e.g., `https://x.com/username/status/...`).
2.  **Open the Panel**: Look for the floating **📦** icon or panel in the top-right.
3.  **Start Scraping**:
    *   Click **"Start Scraping"**.
    *   The tool will scroll through the replies automatically.
    *   *Note: Do not close the tab while it scrolls.*
4.  **Export**:
    *   Once finished, click **Export CSV** to download your data.
    *   Import into Google Sheets to sort/filter your mailbag questions!

---

## 🛠️ Developer Guide

The v2.0 Extension is built with **WXT** (Web Extension Tools) and **TypeScript** for better stability and maintainability.

### Why the "Install" step?
Unlike the old single-file script, the new extension uses modern code (TypeScript) that browsers can't read directly. The "build" step translates this code into a standard Chrome Extension.

### Setup & Build
1.  **Prerequisites**: Install [Node.js](https://nodejs.org/) (v18+).
2.  **Install Dependencies**:
    ```bash
    cd mailbag-extension
    npm install
    ```
3.  **Development Server** (Optional):
    *   Runs a local server that auto-reloads the extension when you change code.
    *   Command: `npm run dev`
4.  **Build for Production**:
    *   Generates the folder you can load into Chrome.
    *   Command: `npm run build`
    *   Output Folder: `.output/chrome-mv3`

### Loading into Chrome
1.  Go to `chrome://extensions`.
2.  Enable **Developer Mode** (top right).
3.  Click **Load Unpacked**.
4.  Select the `.output/chrome-mv3` folder inside `mailbag-extension`.

---

## 📂 Project Structure

- `mailbag-scraper.user.js`: The legacy single-file Userscript (v1.7).
- `mailbag-extension/`: The new WXT + TypeScript Extension project (v2.0).
  - `src/entrypoints/content.ts`: The main logic that runs on Twitter pages.
  - `src/entrypoints/background.ts`: Handles profile fetching and cross-origin requests.
  - `src/lib/`: Reusable logic for scraping, parsing, and exporting.
