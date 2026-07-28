document.getElementById('startBtn').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  
  if (!tab.url.includes('titlepro247.com')) {
    document.getElementById('status').textContent = 'Please navigate to titlepro247.com first';
    return;
  }
  
  chrome.tabs.sendMessage(tab.id, { action: 'startAutomation' }, (response) => {
    if (chrome.runtime.lastError) {
      document.getElementById('status').textContent = 'Error: ' + chrome.runtime.lastError.message;
    } else if (response) {
      document.getElementById('status').textContent = response.status;
    }
  });
});
