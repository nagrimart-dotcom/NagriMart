# Nagri Mart – Order on WhatsApp

A static React + Vite + Tailwind CSS + Firebase web storefront for **Nagri Mart**, featuring local restaurant menus (**Foodyvilla**, **Second Wife**), an 80-item **Grocery** catalog, bilingual **English / Hindi** switching, **Google Sign-In** with saved delivery details (**Phone**, **Street**, **Locality**), **Firestore** order history, and formatted **WhatsApp** ordering (`+91 62636 08042`).

This project has **no continuously running backend server** and builds into a static `dist/` folder designed for **GitHub** + **Cloudflare Pages** automatic deployments.

---

## Project Structure

```text
nagri-mart/
├── public/
│   ├── _headers                 # Cloudflare Pages security & cache headers
│   ├── _redirects               # Cloudflare Pages SPA fallback (/* /index.html 200)
│   └── assets/
│       └── nagri/               # Extracted storefront, category, and product images
├── src/
│   ├── assets/
│   │   └── .gitkeep             # Preserves assets folder for custom unbundled assets
│   ├── components/
│   │   ├── AccountModal.tsx     # Customer delivery profile editor & saved order history
│   │   ├── CompleteProfileModal.tsx # Post-signup prompt for phone, street & locality
│   │   ├── ErrorBoundary.tsx    # Graceful runtime & Firestore error boundary
│   │   ├── LoginPage.tsx        # Sign in / Create account with Google page
│   │   └── Storefront.tsx       # Bilingual storefront, search, cart & WhatsApp checkout
│   ├── contexts/
│   │   └── AuthContext.tsx      # Firebase Google Auth & Firestore profile synchronization
│   ├── data/
│   │   └── nagriData.ts         # Restaurants, Grocery catalog, Hindi translations & prices
│   ├── App.tsx                  # Root application router & state wiring
│   ├── firebase.ts              # Firebase SDK initialization & Firestore error handler
│   ├── index.css                # Tailwind CSS v4 styles & theme variables
│   └── main.tsx                 # React entry point
├── .env.example                 # Environment variable template (no secrets)
├── .gitignore                   # Ignores node_modules, dist, logs, and .env files
├── eslint.config.js             # ESLint config with Firestore security rules plugin
├── firebase-applet-config.json  # Public Firebase web app configuration
├── firebase-blueprint.json      # Firestore schema blueprint
├── firestore.rules              # Hardened Firestore security rules
├── index.html                   # HTML shell, SEO meta tags & Google Fonts
├── package.json                 # Dependencies & build scripts
├── package-lock.json            # Locked npm dependency tree for reproducible builds
├── tsconfig.json                # TypeScript configuration
└── vite.config.ts               # Vite build configuration (outputs to dist/)
```

---

## Install Dependencies

Requires **Node.js 20+** and **npm**:

```bash
npm install
```

---

## Run Locally

Start the local development server on port `3000`:

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## Build for Production

Type-check and build the static production bundle:

```bash
npm run lint
npm run build
```

The production-ready static files are generated inside `dist/`. You can preview the production build locally with:

```bash
npm run preview
```

---

## Deploy to GitHub & Cloudflare Pages

### 1. Push Project to GitHub (`nagri-mart`)

1. Create a new repository on GitHub named **`nagri-mart`**.
2. Push all project files to the `main` branch:

```bash
git init
git add .
git commit -m "Initial Nagri Mart website"
git branch -M main
git remote add origin https://github.com/<your-username>/nagri-mart.git
git push -u origin main
```

### 2. Connect GitHub to Cloudflare Pages

1. Log in to the [Cloudflare Dashboard](https://dash.cloudflare.com/) and open **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Authorize your GitHub account and select the **`nagri-mart`** repository.
3. Configure the build settings:
   - **Production branch:** `main`
   - **Framework preset:** `Vite` (or `None`)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Click **Save and Deploy**.

### 3. Enable Google Sign-In on Your Live Cloudflare Domain

Because Firebase Auth restricts Google Sign-In popups to authorized domains:

1. Open the [Firebase Console](https://console.firebase.google.com/) for your project (`modern-ground-67jcg`).
2. Go to **Authentication** → **Settings** → **Authorized domains**.
3. Click **Add domain** and add your Cloudflare Pages domain (for example, `nagri-mart.pages.dev` and any custom domain you attach).

### 4. How Automatic Deployments Work

Whenever you edit the website in **Google AI Studio** and push the updated files to the `main` branch of `nagri-mart` on GitHub:

1. GitHub notifies Cloudflare Pages automatically via webhook.
2. Cloudflare Pages pulls the latest commit, runs `npm install` and `npm run build`, and publishes the updated `dist/` directory.
3. Your live website updates automatically within ~1 minute with zero manual file uploads.
