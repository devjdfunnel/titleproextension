// TitlePro247 Automation Popup Script

let logs = [];
let logListener = null;

// Format timestamp
function getTimestamp() {
  const now = new Date();
  return now.toLocaleTimeString();
}

// Add log entry
function addLog(message, type = 'info') {
  const timestamp = getTimestamp();
  const logEntry = { timestamp, message, type };
  logs.push(logEntry);
  
  // Update UI if modal is open
  updateLogDisplay();
  
  // Also send to content script for storage
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, { 
        action: 'addLog', 
        log: logEntry 
      });
    }
  });
}

// Update log display in modal
function updateLogDisplay() {
  const logContainer = document.getElementById('logContainer');
  if (!logContainer) return;
  
  logContainer.innerHTML = logs.map(log => `
    <div class="log-entry ${log.type}">
      <span class="log-timestamp">[${log.timestamp}]</span>${escapeHtml(log.message)}
    </div>
  `).join('');
  
  // Auto-scroll to bottom
  logContainer.scrollTop = logContainer.scrollHeight;
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Clear all logs
function clearLogs() {
  logs = [];
  updateLogDisplay();
  addLog('Logs cleared', 'info');
}

// Show logs modal
function showLogsModal() {
  const modal = document.getElementById('logsModal');
  if (modal) {
    modal.classList.add('active');
    updateLogDisplay();
  }
}

// Hide logs modal
function hideLogsModal() {
  const modal = document.getElementById('logsModal');
  if (modal) {
    modal.classList.remove('active');
  }
}

// Initialize popup
document.addEventListener('DOMContentLoaded', () => {
  // Start button handler
  document.getElementById('startBtn').addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab.url || !tab.url.includes('titlepro247.com')) {
      document.getElementById('status').textContent = 'Please navigate to titlepro247.com first';
      addLog('Error: Not on titlepro247.com', 'error');
      return;
    }
    
    addLog('Starting automation...', 'info');
    document.getElementById('status').textContent = 'Automation starting...';
    
    chrome.tabs.sendMessage(tab.id, { action: 'startAutomation' }, (response) => {
      if (chrome.runtime.lastError) {
        const errorMsg = chrome.runtime.lastError.message;
        document.getElementById('status').textContent = 'Error: ' + errorMsg;
        addLog('Error: ' + errorMsg, 'error');
      } else if (response) {
        document.getElementById('status').textContent = response.status;
        addLog(response.status, 'success');
      }
    });
  });
  
  // View logs button handler
  document.getElementById('viewLogsBtn').addEventListener('click', () => {
    showLogsModal();
  });
  
  // Close modal button handler
  document.getElementById('closeModal').addEventListener('click', () => {
    hideLogsModal();
  });
  
  // Clear logs button handler
  document.getElementById('clearLogsBtn').addEventListener('click', () => {
    clearLogs();
  });
  
  // Close modal when clicking outside
  document.getElementById('logsModal').addEventListener('click', (e) => {
    if (e.target.id === 'logsModal') {
      hideLogsModal();
    }
  });
  
  // Listen for log updates from content script
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'updateLogs' && request.log) {
      addLog(request.log.message, request.log.type);
    }
    sendResponse({ received: true });
  });
  
  addLog('Popup initialized. Click "Start Automation" to begin.', 'info');
});
