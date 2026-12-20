# StrayHelp

A mobile-first, community-driven web application that helps people spot, report, and care for stray animals within a 3 km radius.

- **Live Demo:** https://strayhelp.amplifyapp.com
- **Repository:** https://github.com/jun-rn/StrayHelp

---

## Features

- **Live Interactive Map (Leaflet + OpenStreetMap):** Color-coded alert pins centered around your area with a 3 km radius overlay.
- **One-Tap GPS ("Locate Me"):** Uses the browser Geolocation API over HTTPS to jump straight to your current location.
- **Category Filtering:** Filter alerts by **Food & Water**, **Shelter / Bed**, or **Urgent / Injured**.
- **Report a Stray Animal:** Upload or take a photo, pick a category, add a landmark caption, and drop a pin directly on the map.
- **Mark as Helped:** Volunteers can mark an alert as helped (with a celebration toast) or reopen it if needed.
- **All Alerts & Nearest Jump:** Custom animated mascot buttons let you browse every open alert or jump directly to the closest one.
- **Offline-First Persistence:** Saves new reports, uploaded photos (Base64 via `FileReader`), and status updates in `localStorage` so changes survive page refreshes.

---

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, Lucide React
- **Maps:** Leaflet + OpenStreetMap
- **State / Persistence:** `localStorage` + Base64 `FileReader` previews
- **Hosting & CI/CD:** AWS Amplify

---

## How AWS Is Used

- **AWS Amplify (Hosting & CI/CD):** Connected directly to the `jun-rn/StrayHelp` GitHub repository (`main` branch). Every push triggers an automatic build and deploys to a live production HTTPS URL (`https://strayhelp.amplifyapp.com`), which is required for mobile browsers to allow the Geolocation API.
- **AWS Billing & Budgets:** Configured a Zero Spend Budget alert in AWS Billing and Cost Management to monitor usage during development.

### Planned Backend Architecture (Next Phase)
Because this is a newly created AWS account currently completing standard verification, the hackathon build uses an offline-first `localStorage` layer. The app is designed to connect to:
- **AWS Amplify Auth (Amazon Cognito)** for user sign-up and login
- **Amplify Data (Postgres / DynamoDB)** for real-time cross-device sync
- **Amazon S3** for storing uploaded stray animal photos

---

## Running Locally

```bash
git clone [https://github.com/jun-rn/StrayHelp.git](https://github.com/jun-rn/StrayHelp.git)
cd StrayHelp
npm install
npm run dev
