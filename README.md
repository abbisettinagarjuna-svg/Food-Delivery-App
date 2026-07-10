# 🍔 QuickBite

QuickBite is a premium, full-stack food delivery and ride-booking web application similar to platforms like Swiggy and Zomato. The application supports real-time driver tracking, multi-restaurant cart systems, secure wallet-based payments, and dedicated dashboards for customers, restaurant partners, delivery partners, and system administrators.

---

## 🚀 Key Features

* **Multi-Restaurant Cart**: Order dishes from different restaurants simultaneously with automatic order splitting and routing to respective restaurant dashboards.
* **Real-Time GPS Tracking**: Driver location tracking using secure Socket.IO streams, showing live movement on interactive customer tracking maps.
* **Google Maps & Mapbox/Leaflet Integration**: Features search autocomplete for addresses, custom pin-drops for location picking, and route drawing between restaurants and customers.
* **Dedicated Dashboards & Portals**:
  * **Customer**: Browse listings, search cuisines, manage cart, track orders, chat with riders, rate meals.
  * **Restaurant Partner**: Receive orders, progress states (Confirmed -> Preparing -> Out for Delivery), manage menu items, toggle kitchen open/close.
  * **Delivery Partner (Rider)**: Browse open requests pool, accept orders, stream live location, manage earnings wallet and submit withdrawal requests.
  * **Super Admin**: Monitor live analytics, approve/reject rider KYC, handle withdrawals, manage global platform settings.
* **Wallet & Promo Code System**: Pay using a simulated personal wallet, earn cashbacks with promo codes (e.g. `CASHBACK50`), and track transactions.
* **Real-Time Chat**: Live order-specific messaging between customers, riders, and restaurants.
* **KYC verification workflow**: Automated workflow for partners to upload documents and receive admin approvals before gaining system access.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, TailwindCSS, Zustand (State Management), Socket.IO Client, Leaflet / Mapbox, Lucide React (Icons) |
| **Backend** | Node.js, Express, MongoDB & Mongoose OR local fallback JSON database engine, Socket.IO, JSON Web Token (JWT) auth, bcryptjs, Helmet (Secure headers) |
| **Tooling & Logs** | Winston logger (Security auditing), Concurrently, Nodemon, PM2 |

---

## 📋 Prerequisites

Before setting up the project locally, ensure you have:
* **Node.js** (v18.0.0 or higher)
* **npm** (v9.0.0 or higher)
* **MongoDB** installed locally OR a **MongoDB Atlas** connection string (Note: If MongoDB is unavailable, the application automatically falls back to a persistent local JSON database engine).
* **Google Maps API Key** (with Maps JavaScript API, Places API, and Geocoding API enabled).

---

## ⚙️ Installation & Setup

Follow these steps to set up the project locally:

### Step 1: Clone the Repository
```bash
git clone <your-repository-url>
cd Corior
```

### Step 2: Configure Backend Environment Variables
Create a `.env` file in the `backend/` directory and populate it:
```bash
cp backend/.env.example backend/.env
```
Fill in the following variables inside `backend/.env`:
```env
PORT=5000
NODE_ENV=development
JWT_SECRET=your_cryptographically_strong_jwt_secret_at_least_32_chars
MONGODB_URI=mongodb://localhost:27017/corior
FRONTEND_ORIGIN=http://localhost:5173
```

### Step 3: Configure Frontend Environment Variables
Create a `.env` file in the `frontend/` directory and populate it:
```bash
cp frontend/.env.example frontend/.env
```
Fill in the following variables inside `frontend/.env`:
```env
VITE_API_BASE=http://localhost:5000/api
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key
```

### Step 4: Install Dependencies
From the **root** of the project directory, run the install script to automatically install root, backend, and frontend dependencies:
```bash
npm run install:all
```

### Step 5: Start the Development Servers
Run the development script from the root directory to start both the backend server and frontend Vite development server concurrently:
```bash
npm run dev
```
* **Frontend Development Server**: [http://localhost:5173](http://localhost:5173)
* **Backend API Gateway & Health Check**: [http://localhost:5000/health](http://localhost:5000/health)

---

## 💻 Available Scripts

Run these scripts from the root directory:

* `npm run install:all`: Install all node modules for root, backend, and frontend.
* `npm run dev`: Start both frontend and backend concurrently in development mode.
* `npm run backend`: Run the Express API backend dev server using Nodemon.
* `npm run frontend`: Run the Vite React frontend development server.

---

## 📁 Project Structure

```
Corior/
├── backend/
│   ├── config/             # DB connection and winston logger configurations
│   ├── data/               # Seed data and mock database json fallbacks
│   ├── middleware/         # Auth, validation schemas, rate limiting, error handlers
│   ├── models/             # Mongoose schemas (User, Restaurant, Order, etc.)
│   ├── routes/             # REST endpoints (auth, orders, admin, upload, etc.)
│   ├── utils/              # Helper utilities (encryption, location math)
│   └── server.js           # Server entrypoint and Socket.IO real-time gateways
├── frontend/
│   ├── public/             # Static public assets (icons, logos)
│   ├── src/
│   │   ├── assets/         # Images and icons used in styling
│   │   ├── components/     # Reusable layout and map widgets (Map, Autocomplete, toast)
│   │   ├── config/         # API URL variables
│   │   ├── context/        # Legacy React contexts
│   │   ├── pages/          # Complete dashboard pages (Admin, Rider, Customer, etc.)
│   │   ├── store/          # Zustand global stores (auth, cart, theme)
│   │   ├── utils/          # Frontend helpers (audio, file uploads)
│   │   ├── App.jsx         # App router and theme providers
│   │   └── main.jsx        # App bundle mount & refresh-token interceptors
└── package.json            # Root workspaces run scripts config
```

---

## 🔒 Environment Variables Reference

### Backend (`backend/.env`)

| Variable | Description | Default |
| :--- | :--- | :--- |
| `PORT` | The port the Express HTTP server binds to. | `5000` |
| `NODE_ENV` | Environment configuration switch (`development`, `production`, `test`). | `development` |
| `JWT_SECRET` | Secret key used to sign and verify JSON Web Tokens (must be 32+ characters). | N/A (Required) |
| `MONGODB_URI` | MongoDB connection URL. Fallback JSON DB triggers if connection fails. | `mongodb://localhost:27017/corior` |
| `FRONTEND_ORIGIN` | Allowed origin header for CORS requests. | `http://localhost:5173` |

### Frontend (`frontend/.env`)

| Variable | Description | Default |
| :--- | :--- | :--- |
| `VITE_API_BASE` | The target base REST API endpoint for backend requests. | `http://localhost:5000/api` |
| `VITE_GOOGLE_MAPS_API_KEY` | Google Maps developer token for drawing maps and location searches. | N/A (Required) |
