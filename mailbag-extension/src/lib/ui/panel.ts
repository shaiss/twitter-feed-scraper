import type { ScrapedData } from '../../types/types';

export class ControlPanel {
  private panel: HTMLElement | null = null;
  private isMinimized = false;
  private isScraping = false;
  private scrapedData: ScrapedData = {
    mainTweet: null,
    replies: []
  };

  private onStartScraping?: (limit: number | null, fetchProfiles: boolean) => void;
  private onStopScraping?: () => void;
  private onExportCSV?: () => void;
  private onExportJSON?: () => void;
  private onCopyCSV?: () => void;

  constructor() {
    this.createPanel();
  }

  setScrapedData(data: ScrapedData) {
    this.scrapedData = data;
    this.updateExportButtons();
  }

  setCallbacks(callbacks: {
    onStartScraping?: (limit: number | null, fetchProfiles: boolean) => void;
    onStopScraping?: () => void;
    onExportCSV?: () => void;
    onExportJSON?: () => void;
    onCopyCSV?: () => void;
  }) {
    this.onStartScraping = callbacks.onStartScraping;
    this.onStopScraping = callbacks.onStopScraping;
    this.onExportCSV = callbacks.onExportCSV;
    this.onExportJSON = callbacks.onExportJSON;
    this.onCopyCSV = callbacks.onCopyCSV;
  }

  updateStatus(message: string) {
    const statusEl = document.getElementById('mailbag-status');
    if (statusEl) {
      statusEl.textContent = message;
    }
  }

  updateFeed(message: string) {
    const feedEl = document.getElementById('mailbag-feed');
    if (feedEl) {
      feedEl.textContent = message;
      feedEl.title = message;
    }
  }

  setScraping(scraping: boolean) {
    this.isScraping = scraping;
    const startBtn = document.getElementById('mailbag-start-btn');
    const stopBtn = document.getElementById('mailbag-stop-btn');
    
    if (startBtn) startBtn.style.display = scraping ? 'none' : 'flex';
    if (stopBtn) stopBtn.style.display = scraping ? 'flex' : 'none';
  }

  private updateExportButtons() {
    const hasData = this.scrapedData.replies.length > 0 || this.scrapedData.mainTweet;
    const btns = document.querySelectorAll('.mailbag-btn.disabled');
    btns.forEach(btn => {
      if (hasData) {
        btn.classList.remove('disabled');
        (btn as HTMLElement).style.pointerEvents = 'auto';
        (btn as HTMLElement).style.opacity = '1';
      }
    });
  }

  private createPanel() {
    // Remove existing panel if it exists
    const existing = document.getElementById('mailbag-manager-panel');
    if (existing) existing.remove();

    this.panel = document.createElement('div');
    this.panel.id = 'mailbag-manager-panel';
    document.body.appendChild(this.panel);

    // Inject CSS
    this.injectStyles();

    this.render();
  }

  private injectStyles() {
    // Check if styles already injected
    if (document.getElementById('mailbag-styles')) return;

    const link = document.createElement('link');
    link.id = 'mailbag-styles';
    link.rel = 'stylesheet';
    link.href = chrome.runtime.getURL('styles/panel.css');
    document.head.appendChild(link);
  }

  private render() {
    if (!this.panel) return;

    if (this.isMinimized) {
      this.renderMinimized();
    } else {
      this.renderFull();
    }
  }

  private renderMinimized() {
    if (!this.panel) return;

    this.panel.innerHTML = `
      <div class="mailbag-minimized" id="mailbag-minimized">
        <div style="font-size: 24px;">📦</div>
      </div>
    `;

    const minBtn = this.panel.querySelector('#mailbag-minimized');
    if (minBtn) {
      minBtn.addEventListener('click', () => {
        this.isMinimized = false;
        this.render();
      });
      this.makeDraggable(this.panel, minBtn as HTMLElement);
    }
  }

  private renderFull() {
    if (!this.panel) return;

    this.panel.innerHTML = `
      <div class="mailbag-panel-container">
        <div class="mailbag-header" id="mailbag-header">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-weight: 700; font-size: 16px;">📦 Mailbag Manager</span>
            <span style="color: #71767a; font-size: 11px; margin-top: 2px;">v2.0.0</span>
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

        <div class="mailbag-status" id="mailbag-status">Ready to scrape</div>
        <div class="mailbag-feed" id="mailbag-feed"></div>

        <div class="mailbag-options">
          <div class="mailbag-option-row">
            <label>Max Posts</label>
            <input type="number" id="mailbag-limit-input" placeholder="All" class="mailbag-input">
          </div>
          <div class="mailbag-option-row" style="justify-content: flex-start; gap: 10px;">
            <input type="checkbox" id="mailbag-fetch-profiles" checked class="mailbag-checkbox">
            <label for="mailbag-fetch-profiles" style="color: #e7e9ea; font-size: 14px; cursor: pointer; user-select: none;">Fetch Profile Details</label>
          </div>
        </div>

        <div class="mailbag-actions">
          <button id="mailbag-start-btn" class="mailbag-btn primary">Start Scraping</button>
          <button id="mailbag-stop-btn" class="mailbag-btn danger" style="display: none;">Stop Scraping</button>
          
          <div class="mailbag-actions-grid">
            <button id="mailbag-export-csv" class="mailbag-btn secondary disabled">Export CSV</button>
            <button id="mailbag-export-json" class="mailbag-btn secondary disabled">Export JSON</button>
          </div>
          
          <button id="mailbag-copy-csv" class="mailbag-btn outline disabled">Copy CSV</button>
        </div>
      </div>
    `;

    // Attach event listeners
    const minBtn = document.getElementById('mailbag-minimize-btn');
    if (minBtn) {
      minBtn.addEventListener('click', () => {
        this.isMinimized = true;
        this.render();
      });
    }

    const startBtn = document.getElementById('mailbag-start-btn');
    if (startBtn) {
      startBtn.addEventListener('click', () => {
        const limitInput = document.getElementById('mailbag-limit-input') as HTMLInputElement;
        const limit = limitInput?.value ? parseInt(limitInput.value) : null;
        const fetchProfilesInput = document.getElementById('mailbag-fetch-profiles') as HTMLInputElement;
        const fetchProfiles = fetchProfilesInput?.checked ?? true;
        
        if (this.onStartScraping) {
          this.onStartScraping(limit, fetchProfiles);
        }
      });
    }

    const stopBtn = document.getElementById('mailbag-stop-btn');
    if (stopBtn) {
      stopBtn.addEventListener('click', () => {
        if (this.onStopScraping) {
          this.onStopScraping();
        }
      });
    }

    const exportCsvBtn = document.getElementById('mailbag-export-csv');
    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', () => {
        if (this.onExportCSV) {
          this.onExportCSV();
        }
      });
    }

    const exportJsonBtn = document.getElementById('mailbag-export-json');
    if (exportJsonBtn) {
      exportJsonBtn.addEventListener('click', () => {
        if (this.onExportJSON) {
          this.onExportJSON();
        }
      });
    }

    const copyCsvBtn = document.getElementById('mailbag-copy-csv');
    if (copyCsvBtn) {
      copyCsvBtn.addEventListener('click', () => {
        if (this.onCopyCSV) {
          this.onCopyCSV();
        }
      });
    }

    // Make draggable
    const header = document.getElementById('mailbag-header');
    if (header) {
      this.makeDraggable(this.panel, header);
    }

    this.updateExportButtons();
  }

  private makeDraggable(element: HTMLElement, handle: HTMLElement) {
    let isDragging = false;
    let currentX = 0;
    let currentY = 0;
    let initialX = 0;
    let initialY = 0;

    handle.addEventListener('mousedown', (e) => {
      if ((e.target as HTMLElement).tagName === 'BUTTON' || 
          (e.target as HTMLElement).tagName === 'INPUT') {
        return;
      }
      
      initialX = e.clientX - element.offsetLeft;
      initialY = e.clientY - element.offsetTop;
      isDragging = true;
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      e.preventDefault();
      currentX = e.clientX - initialX;
      currentY = e.clientY - initialY;
      element.style.left = currentX + 'px';
      element.style.top = currentY + 'px';
      element.style.right = 'auto';
    });

    document.addEventListener('mouseup', () => {
      isDragging = false;
    });
  }
}

