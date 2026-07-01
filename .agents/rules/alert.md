# 🚨 HYBRID APP ALERT & GUIDELINES 🚨

**PROJECT CONTEXT:** HZ Shop is no longer just a Web App. It has been converted into a Native Android App using **Capacitor**. 

From this point forward, **every new feature must be evaluated for both Web and Mobile (Android) environments.** 

Whenever a new feature is proposed or implemented, you MUST check if it works seamlessly across both platforms. If a feature causes a conflict, requires native bridging, or breaks one of the environments, a **WARNING** must be issued along with the reason.

---

## ⚠️ Web vs. Native App: The Danger Zones

When building for HZ Shop, keep these limitations and warnings in mind:

### 🔴 1. Features Good for Web, BAD (or requiring extra work) for Android
If you add these to the web app, they might break the Android app unless handled carefully.

*   **File Downloads (PDFs, CSVs, Receipts):**
    *   *Web:* Works perfectly using standard `<a href="..." download>` tags or basic JavaScript blobs.
    *   *Android Warning:* The native Android WebView often silently blocks direct file downloads. 
    *   *Solution:* You must use the Capacitor Filesystem API to save files locally on the phone.
*   **Third-Party OAuth Logins (Google/Facebook popups):**
    *   *Web:* Easy to use with `window.open` or standard redirects.
    *   *Android Warning:* Popups can get blocked by the WebView, or the user gets stuck in a browser window they can't close to return to the app.
    *   *Solution:* Requires native Capacitor Auth plugins (like `@capacitor-firebase/authentication`).
*   **Heavy Animations & Huge DOM Trees:**
    *   *Web:* Modern desktop browsers can handle them easily.
    *   *Android Warning:* Mobile WebViews have less RAM and processing power. Heavy animations can cause the app to feel laggy and cheap.

### 🔵 2. Features Good for Android, BAD (or unsupported) for Web
If you add native capabilities, you must ensure the Web app doesn't crash when it tries to use them.

*   **Hardware Access (Fingerprint/FaceID, Bluetooth, Native Camera):**
    *   *Android:* Works great using Capacitor Native Plugins.
    *   *Web Warning:* Most desktop browsers do not have these sensors (or lack standard APIs for them). If your code blindly calls `BiometricAuth.verify()`, the website will throw an error and crash.
    *   *Solution:* Always wrap native calls in platform checks.
*   **Push Notifications (Background):**
    *   *Android:* Standard and highly effective via Firebase Cloud Messaging (FCM).
    *   *Web Warning:* Web Push is supported on some browsers but not iOS Safari, and requires complex Service Worker setups. Don't assume `Capacitor Push` will work on a desktop browser.

---

## 🛠️ Implementation Rules

Whenever we write new code, we must use **Platform Detection** to ensure we don't break either environment.

### Rule 1: Always check the platform
If a feature requires a Capacitor Plugin, check if the app is running natively first.

```typescript
import { Capacitor } from '@capacitor/core';

if (Capacitor.isNativePlatform()) {
  // Safe to run Android-specific plugin code (e.g., Fingerprint)
  await NativeFingerprintPlugin.authenticate();
} else {
  // Web fallback
  console.log("Biometrics not supported on Web. Use password.");
  showPasswordLoginUI();
}
```

### Rule 2: UI Considerations
*   **Mobile Notches/Safe Areas:** The Android app has a status bar at the top and a navigation bar at the bottom. Web layouts must account for `safe-area-inset` CSS variables so the UI isn't hidden under the phone's hardware cutouts.
*   **Touch vs. Click:** Avoid using tiny buttons. A button might be easy to click with a mouse on the Web, but frustrating to tap with a thumb on the Android app.

---

### Rule 3: Always Report Risks
Before implementing ANY feature or making ANY code change, you MUST:
1. **Identify and list ALL risks** — What could go wrong? What side effects could this change have on Web? On Android? On the database? On existing features?
2. **Explain each risk in simple language** — Describe what would happen in real life if this risk occurs.
3. **Provide a solution for each risk** — If there's a way to eliminate or reduce the risk, say so. If a risk is unavoidable, say that too.
4. **Rate each risk** — Use these levels: `ZERO` (completely eliminated), `LOW` (unlikely but possible), `MEDIUM` (needs monitoring), `HIGH` (significant danger), `UNAVOIDABLE` (must accept it).

### Rule 4: Always Ask 10 Open Questions
Before implementing ANY feature, you MUST ask the user **10 open questions** about the feature. These questions should cover:
*   User preferences and design decisions
*   Edge cases the user may not have considered
*   Impact on existing features
*   Platform-specific behavior (Web vs. Android)
*   Performance and storage concerns
*   Security implications
*   Future maintenance considerations

Do NOT start coding until the user has reviewed the questions. The user may choose to answer all, some, or none — but the questions must be asked.

### Rule 5: Always Scan Related Files Before Changes
Before making ANY code changes, you MUST:
1. **Read ALL files** that are directly related to the change (e.g., if changing sync logic, read ALL files in `lib/sync/`).
2. **Read ALL files** that import or depend on the files being changed.
3. **Read the schema** if the change affects data.
4. **Read the AndroidManifest.xml** if the change could affect the Android app.
5. **Read the middleware** if the change affects routing or authentication.

This ensures you have COMPLETE knowledge of the codebase before making changes, so if any issue arises, you know exactly where the problem is and how to fix it.

---

## 🔧 Service Worker Rules

The Service Worker (`public/sw.js`) is a critical piece of the offline architecture. Follow these rules strictly:

### SW Rule 1: Android-Only Registration
The Service Worker is registered **ONLY** when the app is running inside the Android Capacitor WebView. It is NOT registered on the Web App (desktop/mobile browsers). This prevents stale cache issues on the web.

```typescript
import { Capacitor } from '@capacitor/core';

if (Capacitor.isNativePlatform()) {
  navigator.serviceWorker.register('/sw.js');
}
```

### SW Rule 2: Never Cache Convex
The Service Worker must NEVER intercept, cache, or modify any request going to Convex (`.convex.cloud`, `.convex.site`, `wss://` WebSocket connections, or `/api/` routes). These must always pass through to the real internet untouched.

### SW Rule 3: Network-First for HTML
All HTML page requests (navigation) must use a **Network-First** strategy: try the real Vercel server first, only fall back to cache if the network is unavailable. This ensures Android users always get the latest version when they have internet.

---

## 🤖 AI / Agent Instructions
**To all AI Agents and Developers working on this project:**
If the user requests a feature that violates the rules above or requires native plugins, you MUST output a warning in your response before writing the code. 

**MANDATORY CHECKLIST before every feature implementation:**
- [ ] Scanned all related files (Rule 5)
- [ ] Listed all risks with solutions (Rule 3)
- [ ] Asked 10 open questions (Rule 4)
- [ ] Checked platform compatibility — Web vs. Android (Rule 1)
- [ ] Verified Service Worker rules are not violated (SW Rules 1-3)

**Example Warning Format:**
> [!WARNING]
> **Platform Conflict:** The requested feature (e.g., Background Location Tracking) requires native Android permissions and a Capacitor Plugin. 
> *   **Android Impact:** Requires updating the Android `AndroidManifest.xml` and rebuilding the `.apk`. It cannot be updated just via Vercel.
> *   **Web Impact:** Will not function on desktop browsers. We must implement a web fallback.
> *   **Risks:** [List all identified risks with severity levels]
