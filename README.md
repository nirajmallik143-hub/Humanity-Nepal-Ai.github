<div align="center">

<img src="public/assets/aistudio/357107676_03f698c2.jpeg" alt="Mallik Group For Humanity Emblem" width="120" height="120" />

# Sikshya Global AI 🇳🇵

**Universal Education for Humanity — Multilingual AI Mentor, 3D Interactive STEM & Repository Explorer, Coding Lab, Quantum Arena, and Community Learning Hub**

*Engineered by **Niraj Mallik (Mallik Group)** • MIT License*

[![License: MIT](https://img.shields.io/badge/License-MIT-00D4FF.svg)](LICENSE)
[![PWA Ready](https://img.shields.io/badge/PWA-Direct%20Install%20Ready-10B981.svg)](#-direct-app-installation-phone--desktop)
[![Vercel Ready](https://img.shields.io/badge/Vercel-Full--Stack%20Serverless-000000.svg?logo=vercel)](#-deploy-to-vercel-recommended-for-full-ai--backend)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Auto%20Deploy%20Workflow-222222.svg?logo=github)](#-deploy-to-github-pages)

<img src="public/assets/aistudio/mallik_group_3d_logo_be051f10.png" alt="Mallik Group 3D Himalayan View" width="100%" />

</div>

---

## 📱 Direct App Installation (Phone & Desktop)

**Sikshya Global AI** is a full Progressive Web App (PWA) with a registered Workbox service worker, offline shell caching, and `192×192` / `512×512` / maskable & iOS PNG icons — meaning anyone can **install it directly as a native-style app with zero app-store download**.

### 🔗 Open & Install Live App

- **Live Preview URL:** [`https://ais-pre-zwetuu4gnxvg4n3dkoh2od-909219980112.europe-west2.run.app`](https://ais-pre-zwetuu4gnxvg4n3dkoh2od-909219980112.europe-west2.run.app)
- **Vercel Production URL:** `https://<your-vercel-project>.vercel.app` *(after clicking Deploy to Vercel below)*
- **GitHub Pages URL:** `https://<your-github-username>.github.io/<your-repo-name>/` *(auto-deployed on push to `main`)*

### 📲 How Users Install Directly in 1 Tap

| Platform | Direct Installation Steps |
| :--- | :--- |
| **Android (Chrome / Edge / Brave)** | Open the live app link and tap **Install App** (`ONE-TAP OPEN`) in the top toolbar — or open the browser menu (`⋮`) → **Install app** / **Add to Home screen**. |
| **iPhone & iPad (Safari)** | Open the live app link in **Safari** → tap the **Share** button (`□↑`) → tap **Add to Home Screen** → **Add**. Launches full-screen with the Sikshya 7G icon. |
| **Windows / macOS / Linux (Chrome / Edge)** | Open the live app link and click **Install App** in the app toolbar or the **Install (`⊕`)** icon in the browser address bar. Launches as a standalone desktop window. |

---

## ▲ Deploy to Vercel (Recommended for Full AI + Backend)

Vercel hosts **both** the React + Vite frontend (`dist/`) **and** all serverless Gemini AI API routes (`/api/gemini/*`) automatically via `vercel.json` and `/api/gemini/*.ts`.

### 1-Click Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2F%3CYOUR_GITHUB_USERNAME%3E%2Fsikshya-global-ai&env=GEMINI_API_KEY&envDescription=Google%20Gemini%20API%20key%20for%20AI%20Coaching%2C%20Flashcards%2C%20Image%2C%20Music%20%26%20Voice%20Transcription&project-name=sikshya-global-ai&repository-name=sikshya-global-ai)

*(Replace `<YOUR_GITHUB_USERNAME>` in the URL or import your pushed GitHub repository directly at [vercel.com/new](https://vercel.com/new).)*

### Manual Vercel CLI / Dashboard Setup

1. Push this codebase to a GitHub repository.
2. Go to [Vercel Dashboard](https://vercel.com/new) and import the repository (`Framework Preset: Vite` is auto-detected from `vercel.json`).
3. Add Environment Variable in **Project Settings → Environment Variables**:
   - `GEMINI_API_KEY` = your Google Gemini API key *(required for AI Coaching, Homework Scan, Flashcard Generation, Creative Studio, and Voice Transcription)*
   - `VITE_GOOGLE_MAPS_API_KEY` = *(optional, if using Maps features)*
4. Click **Deploy**. Your app will be live on HTTPS with full PWA installability and `/api/gemini/*` serverless endpoints.

---

## 🌐 Deploy to GitHub Pages

A complete GitHub Actions workflow is already included at `.github/workflows/deploy-gh-pages.yml`.

### Steps to Publish on GitHub Pages

1. Push this repository to GitHub on the `main` branch:
   ```bash
   git init
   git add .
   git commit -m "Deploy Sikshya Global AI"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. On GitHub, open **Repository Settings → Pages → Build and deployment**:
   - Set **Source** to **GitHub Actions**.
3. *(Optional — Connect AI endpoints to Vercel)*: Because GitHub Pages serves static files only, you can deploy the `/api/gemini/*` backend on Vercel and add a GitHub Repository Secret under **Settings → Secrets and variables → Actions**:
   - `VITE_API_BASE_URL` = `https://<your-vercel-app>.vercel.app`
4. Every push to `main` (or manual run via **Actions → Deploy Sikshya Global AI to GitHub Pages → Run workflow**) automatically computes the right `VITE_BASE_PATH`, builds the PWA bundle + `404.html` SPA fallback, and publishes to `https://<your-username>.github.io/<your-repo>/`.

---

## ✨ Key Features

- **Warm Multilingual AI Mentor (`AI Coaching`)**: Supports Nepal CDC, Nepal NEB (+2), Cambridge IGCSE/A-Level, IB, and CBSE/NCERT across 11 languages (`English`, `नेपाली`, `हिन्दी`, `اردو`, `বাংলা`, `中文`, `日本語`, `한국어`, `العربية`, `Español`, `Français`) with Universal Script Keyboard, Camera Homework Scan, Voice Input, and calm pacing modes (*Explain Simply*, *Step-by-step*, *Like I'm 12*, *Exam-ready*).
- **Interactive 3D View 🇳🇵 (`Three.js` WebGL + Himalayan Backdrop)**:
  - **3D Human Respiratory System**: Animated inhalation/exhalation lungs & diaphragm, O₂/CO₂ particle airflow, X-Ray pleura transparency toggle, rest/exercise breathing rates, and clickable organs with complete anatomical explanations.
  - **My Repository 3D**: Interactive 3D architecture map of every module, file path, and API/Firestore flow with full code-structure explanations.
  - **Himalayan 3D 🇳🇵**: Interactive parallax Mallik Group sculpture backdrop.
- **Coding & AI Tech Lab (`Coding Lab`)**: Guided tracks for Python, Web/HTML/JS, Algorithms, and AI/ML with live runnable code experiments.
- **Quantum Circuit Arena**: Visual Hadamard/CNOT/Pauli quantum gate simulator with live state probabilities.
- **Progress Dashboard & Achievements**: Study streak tracking, EMAX level progression with celebratory confetti, category pie chart breakdown, customizable **Daily Study Goals**, and milestone badges (*Early Bird*, *Deep Focus*, etc.).
- **Teach & Learn Exchange + Mallik Group Licences**: Peer knowledge exchange where students teach and learn together, plus owner-verified (`nirajmallik143@gmail.com`) **Mallik Group Talent Licence** grants for talented students lacking resources.
- **Flashcards, Creative Media Studio & Study Hubs**: Auto-generated conversation flashcards, educational illustration/soundscape tools, and Firebase-backed peer study communities.

---

## 💻 Local Installation & Development

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# Edit .env and set GEMINI_API_KEY="your_api_key_here"

# 4. Run full-stack development server (Express + Vite + /api/gemini/*)
npm run dev
```

Open `http://localhost:3000` in your browser.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Runs Express + Vite middleware dev server on port `3000` |
| `npm run build` | Builds optimized production frontend + PWA into `dist/` |
| `npm run start` | Serves production build and `/api/gemini/*` via `server.ts` |
| `npm run lint` | Runs `tsc --noEmit` TypeScript verification |

---

## 🔐 Environment Variables

| Variable | Where Needed | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Local `.env` & Vercel | Server-side Google Gemini API key (never exposed to browser) |
| `VITE_API_BASE_URL` | GitHub Pages *(optional)* | Points static GitHub Pages client to a live Vercel `/api/gemini/*` URL |
| `VITE_BASE_PATH` | GitHub Actions *(auto)* | Base subpath for GitHub Pages (`/<repo>/` or `/`) |
| `VITE_GOOGLE_MAPS_API_KEY` | `.env` *(optional)* | Google Maps JavaScript SDK key |

---

## 📄 License & Credits

Released under the **MIT License** — built with care to make universal education accessible everywhere.

**Created by Niraj Mallik • Mallik Group 🇳🇵**  
Contact: `nirajmallik143@gmail.com`
