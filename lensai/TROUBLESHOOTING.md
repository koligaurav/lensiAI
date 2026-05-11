# Troubleshooting: Extension Not Getting AI Responses

## Problem
You can crop images in the extension, but after typing a prompt, you don't get an AI response.

## Quick Fix Checklist

### 1. **Have You Configured an API Key?** ✅
This is the #1 cause! Follow these steps:

1. Click the LensAI extension icon in Chrome toolbar
2. You should see a popup with options to select an AI provider
3. Choose your provider (Claude, ChatGPT, Gemini, or Grok)
4. **Enter your API key** - this is required!
5. Click "Save"

**If you don't see the popup**, the extension may not have loaded:
- Go to `chrome://extensions/`
- Find LensAI and click "Details"
- Check that it's enabled (toggle should be ON)

### 2. **Check Your API Key is Valid** ✅

Each provider requires a valid API key:

- **Claude**: Get from https://console.anthropic.com
- **ChatGPT (OpenAI)**: Get from https://platform.openai.com/account/api-keys
- **Gemini**: Get from https://ai.google.dev
- **Grok (xAI)**: Get from https://console.x.ai

Verify:
- Key is not empty
- No extra spaces before/after
- Key hasn't expired
- Your account has credits/usage available

### 3. **Check Browser Console for Errors** ✅

If you still don't get responses, check the service worker logs:

1. Go to `chrome://extensions/`
2. Find "LensAI" extension
3. Click "Service Worker" link at the bottom
4. A DevTools window opens showing service worker logs
5. Reload the extension (close and re-open popup)
6. Try sending a message again
7. Look for error messages like:
   - `"No provider configured"` → Set API key in popup
   - `"API key is empty"` → Enter valid API key
   - `"Invalid API key"` → Check key format
   - `"Rate limited"` → Too many requests, wait a moment
   - `"Conversation not found"` → Try starting a new chat

### 4. **Check Crop Was Captured** ✅

The extension needs to capture the crop first:

1. Click the green sidebar button
2. Hold Shift and drag to select a region
3. A blur animation should show while capturing
4. Chat panel opens on the right
5. **If no chat panel appears** → Something went wrong with crop

### 5. **Try a Different AI Provider** ✅

If one provider fails, try another:

1. Open extension popup
2. Select a different AI provider (Claude → ChatGPT, etc.)
3. Enter that API key
4. Click "Save"
5. Try asking the question again

This helps identify if the issue is:
- The specific API key is invalid
- That provider's API is down
- Your account doesn't have credits

## Detailed Error Messages & Solutions

### Error: "No AI provider configured"
**Cause**: No API key has been set  
**Fix**: 
1. Click extension popup
2. Select a provider from dropdown
3. Paste your API key
4. Click "Save"

### Error: "API key is empty"
**Cause**: API key field is blank  
**Fix**: 
- Get a valid API key from the provider's website
- Paste it in the popup text field
- Make sure there are no extra spaces
- Click "Save"

### Error: "Conversation not found"
**Cause**: Chat session expired or crashed  
**Fix**:
1. Close the current chat panel (X button)
2. Select a new region with the lasso tool
3. Start a fresh chat

### Error: "No response from AI"
**Cause**: API returned no data  
**Fix**:
1. Check your internet connection
2. Verify API key is valid
3. Check provider's status page (is API down?)
4. Try again in a moment

### Error: "No chunks received"
**Cause**: AI response was empty  
**Fix**: 
- Try rephrasing your question
- Make sure crop image is clear
- Try with a different image region

## Advanced Debugging

### Enable Console Logging in Service Worker

To see detailed logs of what's happening:

1. Go to `chrome://extensions/`
2. Click extension "Details" → "Inspect views" → "service_worker"
3. In DevTools Console, try sending a message
4. You'll see logs like:
```
[LensAI SW] Calling AI provider: openai model: gpt-4o
[LensAI SW] Response completed: 1234 chars
```

### Network Debugging

To see the actual API requests:

1. Open DevTools (F12)
2. Go to Network tab
3. Click extension popup
4. Type a message and send
5. Look for requests to:
   - `api.anthropic.com` (Claude)
   - `api.openai.com` (ChatGPT)
   - `generativelanguage.googleapis.com` (Gemini)
   - `api.x.ai` (Grok)
6. Click request to see status code:
   - 200 = Success
   - 401 = Bad API key
   - 429 = Rate limited
   - 5xx = Provider error

### Test API Key Directly

Test if your API key works by copying one of these curl commands in your terminal:

**Claude:**
```bash
curl https://api.anthropic.com/v1/messages \
  -H "x-api-key: YOUR_API_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -H "content-type: application/json" \
  -d '{"model":"claude-opus-4-5-20251101","max_tokens":100,"messages":[{"role":"user","content":"Hi"}]}'
```

**OpenAI:**
```bash
curl https://api.openai.com/v1/chat/completions \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-4o","messages":[{"role":"user","content":"Hi"}]}'
```

## Still Not Working?

If you've tried all the above, check:

1. **Extension properly installed**?
   - `chrome://extensions/` → Find LensAI → Click "Details"
   - Should show version 0.1.0 (or higher)
   - Should be enabled (toggle ON)

2. **Using Chrome (not Edge/Brave)**?
   - This extension works on Chrome
   - May work on Chromium-based browsers
   - Does NOT work on Firefox or Safari

3. **Website blocking extensions**?
   - Some sites block extensions (e.g., some banking sites)
   - Try on a public site like Google, Wikipedia, or news sites

4. **Browser permissions**?
   - Go to `chrome://extensions/`
   - Click extension "Details"
   - Under "Site access" select "On all sites"

## Performance Notes

- **First message**: Takes 2-5 seconds (includes image processing)
- **Follow-up messages**: 1-3 seconds (text only)
- **OCR on images**: 3-5 seconds if OCR is needed
- **Large images**: May take longer to process

## What Each Step Does

```
1. You select region (Lasso)
   ↓
2. Extension captures image (html2canvas)
   ↓
3. Image cached locally (LRU Cache)
   ↓
4. Chat panel opens
   ↓
5. You type message + send
   ↓
6. Service Worker gets provider config (API key)
   ↓
7. Service Worker packages: image + message + history
   ↓
8. Sends to AI provider's API (Claude/OpenAI/Gemini/Grok)
   ↓
9. AI provider streams response back
   ↓
10. Response appears in chat panel
    ↓
11. Response saved to conversation history
```

If it stops at step 6, you need to configure an API key!

---

**Still stuck?** Check the service worker logs (`chrome://extensions` → extension details → "Inspect views" → "service_worker") and share what error messages you see.
