# 🚀 QuickBite / Corior — Complete End-to-End Cloud Deployment Masterclass

This document provides a comprehensive, beginner-friendly, step-by-step guide to deploying the entire full-stack application (**MongoDB Atlas** + **Node.js/Express Backend** + **React/Vite Web Frontend** + **React Native/Expo Mobile App APK**) from scratch.

---

## 🏗️ 1. Architecture & Deployment Blueprint

When your application runs locally, your computer runs three services simultaneously (`localhost:27017` for MongoDB, `localhost:5000` for API, `localhost:5173` for Web). When deploying to the cloud, each component is hosted on a specialized 24/7 cloud platform:

```
┌────────────────────────────────────────────────────────────────────────┐
│                          GLOBAL INTERNET                               │
└──────────────────┬───────────────────────────────────┬─────────────────┘
                   │                                   │
      ┌────────────▼───────────┐          ┌────────────▼───────────┐
      │   CUSTOMER'S BROWSER   │          │   CUSTOMER'S PHONE     │
      │   (Chrome / Safari)    │          │     (Android APK)      │
      └────────────┬───────────┘          └────────────┬───────────┘
                   │                                   │
                   │ 1. Loads HTML/CSS/JS              │
                   ▼                                   │
      ┌────────────────────────┐                       │
      │     VERCEL CLOUD       │                       │
      │    (Web Frontend)      │                       │
      │ quickbite.vercel.app   │                       │
      └────────────┬───────────┘                       │
                   │                                   │
                   │ 2. Sends API Requests (Login, Cart, Orders)
                   └─────────────────┐  ┌──────────────┘
                                     ▼  ▼
                     ┌──────────────────────────────────┐
                     │           RENDER CLOUD           │
                     │         (Backend Server)         │
                     │ quickbite-backend.onrender.com   │
                     └─────────────────┬────────────────┘
                                       │
                                       │ 3. Reads / Writes Data
                                       ▼
                     ┌──────────────────────────────────┐
                     │          MONGODB ATLAS           │
                     │         (Cloud Database)         │
                     │    cluster0.abc12.mongodb.net    │
                     └──────────────────────────────────┘
```

---

## 📦 Phase 1: Push Your Code to GitHub

Cloud hosting platforms deploy your code directly from your **GitHub repository**. Every time you push a commit to GitHub, your cloud servers automatically update.

### Step-by-Step Instructions:
1. Go to [https://github.com](https://github.com) and log into your account (create one for free if needed).
2. Click the **`+` icon** in the top-right corner and choose **New repository**.
3. Enter repository name: `quickbite-fullstack` (keep **Private** or **Public** checked) and click **Create repository**.
4. Open a terminal (PowerShell or Git Bash) inside your project root folder (`C:\Users\ASUS\Desktop\Corior`) and run:

```bash
# 1. Initialize Git tracking inside your project folder
git init

# 2. Stage all files (excluding node_modules via .gitignore)
git add .

# 3. Create your first commit snapshot
git commit -m "Initial commit for cloud deployment"

# 4. Rename the default branch to 'main'
git branch -M main

# 5. Connect your local repository to your remote GitHub URL
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/quickbite-fullstack.git

# 6. Upload your code to GitHub
git push -u origin main
```

---

## 🗄️ Phase 2: Deploy Your Cloud Database (MongoDB Atlas)

Your cloud backend needs a permanent database accessible from anywhere on the internet.

### Step-by-Step Instructions:
1. Go to [https://www.mongodb.com/cloud/atlas/register](https://www.mongodb.com/cloud/atlas/register) and sign up.
2. Click **Create a Cluster** → select the **M0 Free Tier** (AWS/GCP/Azure) → click **Create Cluster**.
3. **Create a Database User**:
   - Go to **Security → Database Access** on the left menu.
   - Click **Add New Database User**.
   - **Username**: `admin`
   - **Password**: Click **Autogenerate Secure Password** and copy it safely.
   - Click **Add User**.
4. **Allow Cloud Server Network Access**:
   - Go to **Security → Network Access** on the left menu.
   - Click **Add IP Address**.
   - Click **Allow Access From Anywhere (`0.0.0.0/0`)** *(This is required because cloud hosting providers rotate their server IP addresses dynamically)*.
   - Click **Confirm**.
5. **Construct Your Connection String**:
   - Click **Database** on the left menu → click **Connect** on your cluster → select **Drivers (Node.js)**.
   - Copy the URI string provided:
     ```
     mongodb+srv://admin:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
     ```
   - Replace `<password>` with the database password you created in Step 3.
   - Insert `/corior` immediately before the question mark `?` so your database is named `corior`:
     ```
     mongodb+srv://admin:MySecretPassword123@cluster0.xxxxx.mongodb.net/corior?retryWrites=true&w=majority
     ```

---

## ⚙️ Phase 3: Deploy Your Backend API Server (Render.com)

Render hosts your Node.js + Express API server (`backend/`) and keeps it running online 24/7.

### Step-by-Step Instructions:
1. Go to [https://render.com](https://render.com) and sign up using your **GitHub account**.
2. Click **New +** → select **Web Service**.
3. Connect your `quickbite-fullstack` repository.
4. Configure the Web Service settings exactly as follows:
   - **Name**: `quickbite-backend`
   - **Root Directory**: `backend` *(Crucial: Tells Render to navigate into the `backend/` directory)*
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `node server.js`
   - **Instance Type**: **Free**
5. Under **Environment Variables**, click **Add Environment Variable** and add these 4 keys:

| Key | Value | Explanation |
| :--- | :--- | :--- |
| `PORT` | `5000` | Tells Express which port to bind to inside the container. |
| `NODE_ENV` | `production` | Optimizes Express performance and enables secure production headers. |
| `JWT_SECRET` | `your_secure_random_jwt_secret_key_at_least_32_chars_long` | Cryptographic key used to sign user authentication tokens. |
| `MONGODB_URI` | `mongodb+srv://admin:...@cluster0.xxxxx.mongodb.net/corior?...` | Your MongoDB Atlas connection URL from Phase 2. |

6. Click **Create Web Service**.
7. Wait ~2 minutes for deployment. Once completed, copy your live backend HTTPS URL shown at the top left:
   👉 `https://quickbite-backend.onrender.com`

> [!NOTE]
> **Automatic Database Seeding**  
> When your Render backend boots up for the first time, `backend/config/db.js` automatically detects if your cloud database is empty and seeds initial test accounts, restaurants, dishes, and banners automatically!

---

## 🌐 Phase 4: Deploy Your Web Frontend (Vercel.com)

Vercel compiles your React 18 + Vite frontend (`frontend/`) and serves it globally on a super-fast Content Delivery Network (CDN).

### Step-by-Step Instructions:
1. Go to [https://vercel.com](https://vercel.com) and sign up using your **GitHub account**.
2. Click **Add New... → Project** and import your `quickbite-fullstack` repository.
3. In the **Configure Project** screen:
   - Next to **Root Directory**, click **Edit** and select the **`frontend`** folder.
   - The Framework Preset will automatically detect **Vite**.
4. Expand the **Environment Variables** section and add:

| Key | Value | Explanation |
| :--- | :--- | :--- |
| `VITE_API_BASE` | `https://quickbite-backend.onrender.com/api` | Points your frontend API requests to your live Render backend (`/api` appended). |

5. Click **Deploy**.
6. Within 60 seconds, Vercel will generate your live website domain:
   👉 `https://quickbite-fullstack.vercel.app`

---

## 🔒 Phase 5: Configure CORS Security (Connecting Frontend & Backend)

Web browsers block requests from a website (`vercel.app`) to an API on a different domain (`onrender.com`) unless the API explicitly allows that domain via CORS headers.

### Step-by-Step Instructions:
1. Go back to your **Render.com** dashboard → select your `quickbite-backend` service.
2. Click **Environment** on the left menu.
3. Click **Add Environment Variable**:
   - **Key**: `FRONTEND_ORIGIN`
   - **Value**: Your Vercel website URL *(e.g., `https://quickbite-fullstack.vercel.app` — **no trailing slash**)*.
4. Click **Save Changes**. Render will automatically restart your backend service in ~30 seconds with secure CORS headers enabled.

---

## 📱 Phase 6: Generate & Connect Your Mobile APK (Android App)

To generate an Android APK that works anywhere on physical smartphones:

### Step-by-Step Instructions:
1. Open [`mobile/constants/api.js`](file:///c:/Users/ASUS/Desktop/Corior/mobile/constants/api.js).
2. Update the production fallback URL on line 20 to your live Render backend URL:
   ```javascript
   return 'https://quickbite-backend.onrender.com/api';
   ```
3. Generate your standalone APK using **EAS Cloud Build** (No Android Studio required):
   ```bash
   cd mobile
   npm install -g eas-cli
   eas login
   eas build -p android --profile preview
   ```
   *(EAS will compile your APK in the cloud and provide a direct download link and QR code in your terminal).*

---

## 🛠️ 7. Troubleshooting Handbook

| Problem | Likely Cause | Exact Solution |
| :--- | :--- | :--- |
| **`Failed to fetch` on Login** | Backend asleep or incorrect `VITE_API_BASE`. | 1. Render Free tier sleeps after 15 min of inactivity. First request takes ~30s to wake up.<br>2. Check Vercel environment variable `VITE_API_BASE` ends with `/api` and has no trailing slash. |
| **CORS Policy Error in Console** | `FRONTEND_ORIGIN` mismatch. | Verify `FRONTEND_ORIGIN` in Render Environment exactly matches your Vercel URL without a trailing slash. |
| **Database Connection Error** | MongoDB Atlas IP blocked. | Ensure `0.0.0.0/0` is added to **Network Access** in MongoDB Atlas. |
