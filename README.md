# TitlePro247 Automation Chrome Extension

A Chrome extension that automates property search and document processing on titlepro247.com.

## Features

- **Auto-detect "No Properties"**: Sends webhook notification when no properties are found
- **Click Buy Now**: Automatically clicks the buy now button when enabled
- **Handle Duplicate Documents**: Detects and handles duplicate document modals
- **Find Owner Name**: Extracts primary owner name from property records
- **Document Processing**: Finds and processes deed and mortgage documents
- **OpenAI Integration**: Uploads downloaded PDFs to OpenAI for later processing

## Installation

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the folder containing these files

## Usage

1. Navigate to `https://www.titlepro247.com/PDV?Address=YOUR_ADDRESS&CityStateZip=&Nationwide=false&PDVSearchType=3&lfips=&ltype=&qt_id=YOUR_UUID`
2. Click the extension icon in the toolbar
3. Click "Start" to begin automation

## Configuration

### OpenAI API Key

Before using the OpenAI integration, you must update the API key in `content.js`:

```javascript
const OPENAI_API_KEY = 'your-actual-openai-api-key';
```

Replace `'YOUR_OPENAI_API_KEY'` with your actual OpenAI API key.

### Webhook URL

The webhook URL is pre-configured to: `https://webhook.site/a6c352e3-f114-413e-8a3d-76b19f65baa0`

You can change this in `content.js` if needed:

```javascript
const WEBHOOK_URL = 'https://your-webhook-url.com/endpoint';
```

## How It Works

### 1. PDV Search Page
- Waits for DOM content loaded
- Checks for "No Properties found." alert
- If found, sends webhook with `qt_id` and `Address` query params
- Waits for `#buyNow:not(disabled)` button
- Clicks the button
- Monitors for `#modal-dup-documents` popup
- If visible, extracts ID from `table#duplicate-orders tbody tr td:nth-child(6)`
- Opens `https://www.titlepro247.com/Orders/Home/Html/{id}`

### 2. Home/Html Page
- Iterates through table rows to find "Primary Owner Name(s)"
- Extracts owner name from next cell
- Finds "Transaction Summary" section
- Iterates through rows (skipping headers)
- Matches documents where:
  - `td:nth-child(3)` contains "deed" or "mortgage" (case-insensitive)
  - `td:nth-child(7)` matches owner name (a-z only comparison)
- For each matching document:
  - Clicks `td:nth-child(6)` to open purchase modal
  - Waits for `#purchaseDoc` popup
  - Clicks `#submitPurchase`
  - Handles duplicate modal if appears
  - Opens PDF at `https://www.titlepro247.com/Orders/Home/Pdf/{id}`
  - Downloads PDF as blob
  - Uploads to OpenAI API

## Console Logs

The extension logs all actions to the browser console with the prefix `[TitlePro247 Auto]`. Open DevTools (F12) to monitor progress.

### Popup Log Modal

The extension now includes a **log modal** in the popup UI:

- Click **"View Logs"** button to see real-time automation logs
- Logs are color-coded:
  - 🟢 **Green**: Success messages
  - 🔴 **Red**: Error messages  
  - 🟡 **Yellow**: Warning messages
  - 🔵 **Blue**: Info messages
- Each log entry includes a timestamp
- Click **"Clear Logs"** to reset the log history
- Logs automatically scroll to show the latest entries

## File Structure

```
├── manifest.json      # Extension configuration
├── popup.html         # Extension popup UI
├── popup.js           # Popup logic
├── content.js         # Main automation script
└── README.md          # This file
```

## Notes

- The extension runs automatically when you're on titlepro247.com pages
- Make sure you're logged into titlepro247.com before running
- Some operations may require user interaction depending on site behavior
- PDF download/upload depends on CORS settings and authentication

## Troubleshooting

1. **Extension not working**: Check console for errors in DevTools
2. **No webhook sent**: Verify the selector `#search-bar .alert-danger` matches
3. **Documents not found**: Ensure the page structure matches expected selectors
4. **OpenAI upload fails**: Verify API key and check CORS settings
