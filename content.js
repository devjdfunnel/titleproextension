// TitlePro247 Automation Content Script

let automationState = {
  ownerName: null,
  deedFileId: null,
  mortgageFileId: null,
  openAiFileIds: []
};

const WEBHOOK_URL = 'https://webhook.site/a6c352e3-f114-413e-8a3d-76b19f65baa0';

// Enhanced logging that sends to popup
function log(message, type = 'info') {
  console.log('[TitlePro247 Auto]', message);
  
  // Send log to popup for display
  chrome.runtime.sendMessage({ 
    action: 'updateLogs', 
    log: { message, type, timestamp: new Date().toLocaleTimeString() } 
  });
}

function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

function normalizeText(text) {
  return (text || '').toLowerCase().replace(/[^a-z]/g, '');
}

async function sendWebhook(qtId, address) {
  try {
    await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ qt_id: qtId, address: address })
    });
    log('Webhook sent successfully', 'success');
  } catch (error) {
    log('Webhook error: ' + error.message, 'error');
  }
}

function waitForSelector(selector, timeout = 30000) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(selector)) {
      resolve(document.querySelector(selector));
      return;
    }
    
    const observer = new MutationObserver(() => {
      const element = document.querySelector(selector);
      if (element) {
        observer.disconnect();
        resolve(element);
      }
    });
    
    observer.observe(document.body, { childList: true, subtree: true });
    
    setTimeout(() => {
      observer.disconnect();
      reject(new Error(`Timeout waiting for ${selector}`));
    }, timeout);
  });
}

function waitForElementVisible(selector, timeout = 30000) {
  return new Promise((resolve, reject) => {
    const element = document.querySelector(selector);
    if (element && element.offsetParent !== null) {
      resolve(element);
      return;
    }
    
    const observer = new MutationObserver(() => {
      const el = document.querySelector(selector);
      if (el && el.offsetParent !== null) {
        observer.disconnect();
        resolve(el);
      }
    });
    
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    
    setTimeout(() => {
      observer.disconnect();
      reject(new Error(`Timeout waiting for ${selector} to be visible`));
    }, timeout);
  });
}

async function checkNoPropertiesAndSendWebhook() {
  const alertElement = document.querySelector('#search-bar .alert-danger');
  if (alertElement && alertElement.textContent.trim() === 'No Properties found.') {
    log('No Properties found - sending webhook', 'warning');
    const urlParams = new URLSearchParams(window.location.search);
    const qtId = urlParams.get('qt_id');
    const address = urlParams.get('Address');
    await sendWebhook(qtId, address);
    return true;
  }
  return false;
}

async function handleDuplicateDocumentsModal(isPdfFlow = false) {
  try {
    const modal = await waitForElementVisible('#modal-dup-documents', 5000);
    log('Duplicate documents modal detected', 'warning');
    
    if (isPdfFlow) {
      const idCell = document.querySelector('#duplicate-orders tbody tr td:nth-child(4)');
      const id = idCell ? idCell.innerText.trim() : null;
      if (id) {
        log(`Opening PDF for duplicate order ID: ${id}`, 'info');
        window.open(`https://www.titlepro247.com/Orders/Home/Pdf/${id}`, '_blank');
      }
    } else {
      const idCell = document.querySelector('#duplicate-orders tbody tr td:nth-child(6)');
      const id = idCell ? idCell.innerText.trim() : null;
      if (id) {
        log(`Opening Home page for duplicate order ID: ${id}`, 'info');
        window.location.href = `https://www.titlepro247.com/Orders/Home/Html/${id}`;
      }
    }
    
    return true;
  } catch (error) {
    log('No duplicate documents modal or timeout', 'info');
    return false;
  }
}

function findOwnerName() {
  log('Finding owner name...', 'info');
  const rows = document.querySelectorAll('table tr');
  
  for (const row of rows) {
    const cells = row.querySelectorAll('td');
    for (let i = 0; i < cells.length; i++) {
      if (cells[i].textContent.includes('Primary Owner Name(s)')) {
        if (cells[i + 1]) {
          const ownerName = cells[i + 1].textContent.trim();
          log(`Found owner name: ${ownerName}`, 'success');
          return ownerName;
        }
      }
    }
  }
  log('Owner name not found', 'error');
  return null;
}

async function findAndProcessDocuments(ownerName) {
  log(`Searching for documents for owner: ${ownerName}`, 'info');
  const normalizedOwnerName = normalizeText(ownerName);
  
  const sectionHeaders = document.querySelectorAll('tr.ReportNameSectionHeaders');
  let transactionSummaryRow = null;
  
  for (const header of sectionHeaders) {
    if (header.textContent.includes('Transaction Summary')) {
      transactionSummaryRow = header;
      break;
    }
  }
  
  if (!transactionSummaryRow) {
    log('Transaction Summary section not found', 'error');
    return [];
  }
  
  const filesToProcess = [];
  let currentRow = transactionSummaryRow.nextElementSibling;
  
  while (currentRow) {
    if (currentRow.classList.contains('ReportNameSectionHeaders') || 
        currentRow.classList.contains('SubSectionHeadersAltRows')) {
      currentRow = currentRow.nextElementSibling;
      continue;
    }
    
    const cells = currentRow.querySelectorAll('td');
    if (cells.length >= 7) {
      const docType = cells[2] ? cells[2].textContent.toLowerCase() : '';
      const docOwner = cells[6] ? normalizeText(cells[6].textContent) : '';
      
      if ((docType.includes('deed') || docType.includes('mortgage')) && 
          docOwner === normalizedOwnerName) {
        const fileId = cells[5] ? cells[5].textContent.trim() : null;
        const docTypeName = docType.includes('deed') ? 'deed' : 'mortgage';
        
        if (fileId) {
          log(`Found ${docTypeName} file ID: ${fileId}`, 'success');
          filesToProcess.push({ type: docTypeName, id: fileId });
        }
      }
    }
    
    currentRow = currentRow.nextElementSibling;
  }
  
  log(`Found ${filesToProcess.length} files to process`, 'info');
  return filesToProcess;
}

async function purchaseDocument(fileId) {
  log(`Purchasing document: ${fileId}`, 'info');
  
  const cell = document.querySelector(`td:nth-child(6)`);
  // Find the clickable element in the cell that matches our fileId
  const rows = document.querySelectorAll('tr');
  for (const row of rows) {
    const cells = row.querySelectorAll('td');
    if (cells.length >= 6 && cells[5].textContent.trim() === fileId) {
      const clickable = cells[5].querySelector('a, button, [onclick]') || cells[5];
      clickable.click();
      break;
    }
  }
  
  try {
    const purchaseModal = await waitForElementVisible('#purchaseDoc', 5000);
    log('Purchase modal opened', 'success');
    
    const submitBtn = await waitForSelector('#submitPurchase', 5000);
    submitBtn.click();
    log('Clicked submit purchase', 'info');
    
    const isDuplicate = await handleDuplicateDocumentsModal(true);
    
    if (!isDuplicate) {
      log(`Opening PDF: ${fileId}`, 'info');
      window.open(`https://www.titlepro247.com/Orders/Home/Pdf/${fileId}`, '_blank');
    }
    
    return true;
  } catch (error) {
    log('Error purchasing document: ' + error.message, 'error');
    return false;
  }
}

async function downloadPdfAsBlob(url) {
  try {
    log(`Downloading PDF: ${url}`, 'info');
    const response = await fetch(url);
    const blob = await response.blob();
    log('PDF downloaded successfully', 'success');
    return blob;
  } catch (error) {
    log('Error downloading PDF: ' + error.message, 'error');
    return null;
  }
}

async function uploadToOpenAI(blob, filename) {
  // Note: You need to add your OpenAI API key
  const OPENAI_API_KEY = 'YOUR_OPENAI_API_KEY';
  
  const formData = new FormData();
  formData.append('file', blob, filename);
  formData.append('purpose', 'assistants');
  
  try {
    log(`Uploading to OpenAI: ${filename}`, 'info');
    const response = await fetch('https://api.openai.com/v1/files', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`
      },
      body: formData
    });
    
    const data = await response.json();
    if (data.id) {
      log(`Uploaded to OpenAI: ${data.id}`, 'success');
      return data.id;
    } else {
      log('OpenAI upload failed: ' + JSON.stringify(data), 'error');
    }
  } catch (error) {
    log('OpenAI upload error: ' + error.message, 'error');
  }
  
  return null;
}

async function processDocumentsOnHomePage() {
  log('Processing documents on Home page', 'info');
  
  const ownerName = findOwnerName();
  if (!ownerName) {
    log('Could not find owner name', 'error');
    return;
  }
  
  automationState.ownerName = ownerName;
  
  const files = await findAndProcessDocuments(ownerName);
  log(`Found ${files.length} files to process`, 'info');
  
  for (const file of files) {
    await purchaseDocument(file.id);
    
    // Wait a bit for PDF to open/download
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Download and upload to OpenAI
    const pdfUrl = `https://www.titlepro247.com/Orders/Home/Pdf/${file.id}`;
    const blob = await downloadPdfAsBlob(pdfUrl);
    
    if (blob) {
      const openAiFileId = await uploadToOpenAI(blob, `${file.type}_${file.id}.pdf`);
      if (openAiFileId) {
        automationState.openAiFileIds.push(openAiFileId);
      }
    }
  }
  
  log(`Processing complete. OpenAI File IDs: ${JSON.stringify(automationState.openAiFileIds)}`, 'success');
}

async function runAutomation() {
  log('Starting automation...', 'info');
  
  const currentUrl = window.location.href;
  
  // Check if we're on the PDV search page
  if (currentUrl.includes('/PDV')) {
    log('On PDV search page', 'info');
    
    // Wait for DOM content loaded
    if (document.readyState === 'loading') {
      await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve));
    }
    
    // Check for no properties alert
    const noProperties = await checkNoPropertiesAndSendWebhook();
    if (noProperties) {
      return;
    }
    
    // Wait for buyNow button
    try {
      const buyNowBtn = await waitForSelector('#buyNow:not([disabled])');
      log('Buy Now button found, clicking...', 'success');
      buyNowBtn.click();
      
      // Register mutation observer for duplicate documents modal
      const modalObserver = new MutationObserver(async () => {
        const modal = document.querySelector('#modal-dup-documents');
        if (modal && modal.offsetParent !== null) {
          log('Duplicate documents modal detected via observer', 'warning');
          modalObserver.disconnect();
          await handleDuplicateDocumentsModal(false);
        }
      });
      
      modalObserver.observe(document.body, { childList: true, subtree: true });
      
      // If modal doesn't appear, system will auto-open the URL with unique ID
      setTimeout(() => {
        modalObserver.disconnect();
        log('No duplicate modal - would auto-open with unique ID', 'info');
      }, 3000);
      
    } catch (error) {
      log('Error with buyNow: ' + error.message, 'error');
    }
  }
  
  // Check if we're on the Home/Html page
  if (currentUrl.includes('/Orders/Home/Html/')) {
    await processDocumentsOnHomePage();
  }
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'startAutomation') {
    runAutomation();
    sendResponse({ status: 'Automation started' });
  } else if (request.action === 'addLog' && request.log) {
    // Receive logs from popup if needed
    console.log('[TitlePro247 Auto] Log from popup:', request.log);
    sendResponse({ received: true });
  }
  return true;
});

// Auto-run if already on the page
if (window.location.href.includes('titlepro247.com')) {
  log('Page loaded, checking automation state...', 'info');
  runAutomation();
}
