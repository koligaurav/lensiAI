# Local Files & Chrome Security Restrictions

## The Problem You Encountered

When you tried to use the extension on a **local PDF file** (opened via `file://` protocol), you got these errors:

```
Error: Access to storage is not allowed from this context
Error: Extension context invalidated
Unsafe attempt to load URL file:///...
```

## Why These Errors Happen

Chrome has **strict security restrictions** for local files to protect your computer:

### 1. **"Access to storage is not allowed from this context"**

**What happened:**
- The extension tried to save data to `chrome.storage.session`
- Local files (`file://` protocol) can't access browser storage

**Why Chrome does this:**
- Local files are treated as untrusted code
- Prevents malicious scripts from accessing sensitive data
- Each `file://` URL is a separate security zone

### 2. **"Extension context invalidated"**

**What happened:**
- The content script tried to send a message to the service worker
- The connection failed because of the unstable file:// context
- The service worker timed out waiting for the storage to succeed

**Why Chrome does this:**
- File URLs have no CORS (Cross-Origin Resource Sharing) support
- Communication between extension components is less reliable
- Service workers can't reliably reach content scripts on file:// pages

### 3. **"Unsafe attempt to load URL file://..."**

**What happened:**
- The browser detected an attempt to access a local file from the extension

**Why Chrome does this:**
- Prevents attacks where a webpage tries to read your local files
- Each file:// URL is isolated from all other URLs

## The Solution

### For Best Support: Use a Web Server Instead

Open your PDF through a **web server** instead of as a local file:

```bash
# Option 1: Use Python's built-in server
python -m http.server 8000

# Option 2: Use Node.js simple-http-server
npx http-server

# Option 3: Use any other server (Apache, Nginx, etc.)
```

Then open: `http://localhost:8000/path/to/FEA%20Analysis.pdf`

**Benefits:**
✅ Full extension support  
✅ Reliable communication  
✅ Access to all storage features  
✅ No security warnings  

### For Local Files: Graceful Degradation

The extension has been updated to **gracefully handle** local files:

1. ✅ **Detects** when you're on a `file://` URL
2. ✅ **Logs** helpful information to console
3. ✅ **Shows** a user-friendly error message
4. ✅ **Suggests** opening from a web server instead

**Updated error message:**
```
⚠️ Error: Extensions have limited support on local files (file:// protocol). 
Please open the PDF from a web server or use a regular web page instead.
```

## How to Check the Logs

To see what's happening:

1. **Open DevTools** (F12)
2. **Go to Console tab**
3. **Look for messages starting with `[LensAI]`**

Examples:
```
[LensAI] Running on local file - some features may be limited
[LensAI] Could not store to session storage (may be local file)
[LensAI] Tip: Open the PDF from a web server instead of a local file for full support
```

## Testing the Extension

### ✅ Works Great On:
- Regular websites: `https://google.com`, `https://wikipedia.org`
- Local web servers: `http://localhost:8000/file.pdf`
- Any HTTPS page with proper domain
- Any HTTP page

### ⚠️ Limited Support On:
- Local files: `file:///C:/Users/.../file.pdf`
- Restricted pages: Incognito mode on some sites
- Pages with strict CSP (Content Security Policy)

## Step-by-Step: Get It Working

### Option A: Serve PDF from Web Server (Recommended)

1. **Start a web server:**
   ```bash
   cd "E:\Game Of throwns"
   python -m http.server 8000
   ```

2. **Open in Chrome:**
   ```
   http://localhost:8000/FEA%20Analysis_%20Plate%20with%20a%20Hole%20(1).pdf
   ```

3. **Use the extension normally** - all features work!

### Option B: Use a Regular Website

1. Go to any regular website: `google.com`, `wikipedia.org`, etc.
2. Activate the extension
3. Crop a region
4. Ask your AI questions

### Option C: Convert PDF to Images

1. Open the PDF in a PDF viewer
2. Take screenshots of the parts you want to analyze
3. Open the images in a browser (as `file://` or upload to a website)
4. Use the extension on the images

## Technical Details

### What Changed in the Code

Updated files with better error handling:

1. **src/content/index.ts**
   - Added `isLocalFile()` check
   - Wrapped storage access in try-catch
   - Added helpful error messages

2. **src/content/chat-panel.ts**
   - Added `showGlobalError()` method
   - Shows errors even when no panel is open

3. **src/content/sidebar-button.ts**
   - Added DOM availability check
   - Graceful fallback if document.body doesn't exist

### Storage Access Pattern

```typescript
// Before (would fail on file://)
await chrome.storage.session.set({ latestCrop: crop.cropId })

// After (graceful degradation)
try {
  await chrome.storage.session.set({ latestCrop: crop.cropId })
} catch (error) {
  console.warn('Could not store to session storage (may be local file)')
  // Continue anyway - extension still works without persistent storage
}
```

## FAQ

**Q: Can I use the extension on local files?**  
A: Limited support. It will try, but storage/communication may fail. Use a web server for best results.

**Q: Why does it matter if it's file:// vs http://?**  
A: Security. File URLs have no origin, so Chrome treats each one as isolated. HTTP has a domain, which allows extension communication.

**Q: Will my images be uploaded to the internet?**  
A: No! The extension processes images locally first, then only sends them to your chosen AI provider (Claude, OpenAI, etc.) with your permission.

**Q: How do I know if it's working?**  
A: Check the console (F12) for `[LensAI]` log messages. If you see errors, follow the suggestions.

**Q: Do I need to buy anything?**  
A: Only if you use paid AI providers (Claude, ChatGPT, Gemini). The extension itself is free.

---

**Recommended:** Use a local web server to open PDFs - it's the most reliable way to use the extension! 🚀
