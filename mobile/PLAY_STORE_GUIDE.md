# 🚀 Corior — Google Play Store Submission Guide

Complete step-by-step instructions to publish the Corior Android app to the Google Play Store.

---

## Prerequisites

Before starting, ensure you have:
- [ ] A **Google Play Developer Account** ($25 one-time fee at https://play.google.com/console)
- [ ] An **Expo Account** (free at https://expo.dev)
- [ ] **EAS CLI** installed: `npm install -g eas-cli`
- [ ] **Node.js 18+** installed
- [ ] Android Studio + Android SDK (optional, for local emulator testing)

---

## Step 1: Configure Your App Identity

Edit `mobile/app.json` and update:
```json
{
  "expo": {
    "name": "Corior",
    "android": {
      "package": "com.yourcompany.corior"
    }
  }
}
```
> ⚠️ The `package` name must be unique on Play Store and **can never be changed** after publishing.

---

## Step 2: Install Dependencies

```bash
cd Corior/mobile
npm install
```

---

## Step 3: Configure Backend URL

Edit `mobile/constants/api.js`:
```js
// For production, set your deployed backend URL:
export const API_BASE = 'https://api.corior.com/api';
```

---

## Step 4: Test on Android Emulator

```bash
# Start the Expo dev server
cd Corior/mobile
npx expo start --android

# OR test on a physical device:
npx expo start
# Scan the QR code with Expo Go app
```

---

## Step 5: Login to EAS

```bash
eas login
# Enter your Expo account credentials
```

---

## Step 6: Configure EAS Build

```bash
cd Corior/mobile
eas build:configure
```

This creates/updates `eas.json`. Confirm the production profile uses `app-bundle`.

---

## Step 7: Build the Android App Bundle (AAB) — Play Store Format

```bash
eas build -p android --profile production
```

- EAS will ask you to generate a new keystore — choose **Yes** (EAS manages it securely)
- Build runs in the cloud (~10-20 minutes)
- Download the `.aab` file from the EAS dashboard link it prints

> ✅ The `.aab` (Android App Bundle) is the **mandatory format** for new Play Store apps since August 2021.

---

## Step 8: Prepare Play Store Assets

You'll need these assets for your Play Console listing:

| Asset | Size | Notes |
|:---|:---|:---|
| App Icon | 512×512 PNG | No alpha channel, no rounded corners (Google adds them) |
| Feature Graphic | 1024×500 PNG | Shown at top of your store listing |
| Screenshots | Min 2, up to 8 | Phone screenshots (1080×1920 or similar) |
| Short Description | Max 80 chars | "Premium food delivery & ride booking" |
| Full Description | Max 4000 chars | Use the app's feature list |

---

## Step 9: Create App in Play Console

1. Go to https://play.google.com/console
2. Click **Create app**
3. Fill in:
   - App name: **Corior**
   - Default language: English (or your primary language)
   - App type: **App** (not game)
   - Free or paid: **Free**
4. Click **Create app**

---

## Step 10: Set Up Internal Testing Track

1. In Play Console → **Testing → Internal testing**
2. Click **Create new release**
3. Upload your `.aab` file
4. Add release notes
5. Click **Save → Review release → Start rollout**
6. Add **at least 12 testers** (email addresses)
7. Send them the testing opt-in link

> ⚠️ **Required for new accounts**: You must run an internal/closed test with **12+ active testers for 14 consecutive days** before you can apply for production access.

---

## Step 11: Complete Data Safety Form (Mandatory)

In Play Console → **Policy → App content → Data safety**:

| Question | Answer for Corior |
|:---|:---|
| Does your app collect user data? | **Yes** |
| Location (Approximate) | Collected, not shared with third parties |
| Location (Precise) | Collected during active use, for delivery tracking |
| Personal info (Name, Email, Phone) | Collected, required for app functionality |
| Financial info (Purchase history) | Collected |
| Does your app allow account creation? | **Yes** |
| Does your app allow account deletion? | **Yes** → provide in-app path description |
| Account deletion URL | `https://corior.com/delete-account` or your privacy policy URL |

---

## Step 12: Add Privacy Policy

1. Host your privacy policy at a public URL (e.g., `https://corior.com/privacy`)
   - The in-app Privacy Policy screen covers the content
   - You can host it as a simple HTML page on GitHub Pages for free
2. In Play Console → **Store presence → Store listing** → Privacy Policy URL field
3. Paste your privacy policy URL

---

## Step 13: Content Rating Questionnaire

1. Play Console → **Policy → App content → Content rating**
2. Click **Start questionnaire**
3. Select category: **Utility**
4. Answer: No violence, no sexual content, no user-generated content that isn't moderated
5. Submit → you'll receive a rating (typically **Everyone**)

---

## Step 14: Store Listing Setup

1. Play Console → **Grow → Store presence → Main store listing**
2. Fill in:
   - **App name**: Corior — Food Delivery & Ride Booking
   - **Short description**: Order food & book rides. Fast delivery, live GPS tracking.
   - **Full description**: Use the feature list from README.md
3. Upload screenshots (take them from the Android emulator)
4. Upload Feature Graphic (1024×500)
5. Set **Category**: Food & Drink → Food delivery

---

## Step 15: Apply for Production

After 14 days of successful closed testing with 12+ active testers:
1. Play Console → **Testing → Closed testing** → click your track
2. Click **Promote release → Production**
3. Google reviews your app (typically 1-7 business days for new apps)
4. Once approved, your app goes live on the Play Store!

---

## 🔒 Play Store Compliance Checklist

Verify before submitting:

### Technical Requirements
- [x] Target SDK Version: **35** (Android 15) ✅ set in app.json
- [x] Minimum SDK: **24** (Android 7.0) ✅ set in app.json
- [x] Published as **.aab** (App Bundle) format ✅ eas.json production profile
- [x] App signed with Play App Signing ✅ EAS handles this automatically

### Policy Requirements
- [x] Privacy Policy hosted and linked ✅ privacy-policy screen + URL in app.json
- [x] Account deletion in-app ✅ Profile → Delete Account → DeleteAccountModal
- [x] Account deletion backend endpoint ✅ DELETE /api/auth/account
- [x] Location permission disclosure ✅ LocationDisclosure modal before permission request
- [x] No background location without justification ✅ only foreground location used
- [x] Payment for physical goods via third party ✅ not using Play Billing (correct for food delivery)
- [x] Data Safety form filled ✅ instructions above

### Content Requirements
- [x] No deceptive pricing ✅ all fees shown clearly in bill summary
- [x] No hidden subscriptions ✅ N/A
- [x] Accurate store listing ✅ matches app functionality

---

## 🛠 Troubleshooting

### Build fails with "SDK not found"
Run `npx expo doctor` and follow the fix instructions.

### App crashes on emulator
Check that `API_BASE` points to a running backend (`10.0.2.2:5000` for emulator, your LAN IP for physical device).

### "Missing google-services.json" error
Remove the `"googleServicesFile"` line from `app.json` if you're not using Firebase.

### EAS build quota exceeded
EAS free tier allows 30 builds/month. Use `eas build --local` if needed (requires Android Studio).

---

## 📞 Support

For Play Store policy questions: https://support.google.com/googleplay/android-developer
For EAS build issues: https://docs.expo.dev/eas/
For Corior backend issues: see `backend/README.md`
