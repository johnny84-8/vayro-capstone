# VAYRO mobile and web app

This Expo app provides the VAYRO Buyer and Seller experience on Android, iOS, and the web. Its Node.js and MySQL API is in `../backend`.

## Run locally

Open two PowerShell windows. Start the backend:

```powershell
cd "C:\Users\USER\Desktop\CLASS WORK1\vayro-preview\backend"
npm.cmd install
npm.cmd start
```

Start the Expo frontend:

```powershell
cd "C:\Users\USER\Desktop\CLASS WORK1\vayro-preview\frontend"
npm.cmd install
npm.cmd run web
```

The Expo web preview uses the backend at `http://127.0.0.1:3210`. For Android emulators, the API defaults to `http://10.0.2.2:3210`. Copy `.env.example` to `.env` to point a phone or another device to the computer running the API.

## Main flows

- Buyers and Sellers register or log in, switch account types from their profile, and get separate actions.
- Sellers publish services and products. Buyers see Seller requests and service bookings in their activity.
- Sellers accept or decline product requests before online payment. The app includes Paystack checkout only when the backend has keys configured.
- Product orders and service bookings provide chat after acceptance, status tracking, and a combined transaction history.
- Buyers can leave a five-star review after a product is delivered or a service is completed and paid.
- The Market and Opportunities screens include clearly marked sample listings only in development.

For online deployment, see the project-level `vercel.json` and backend deployment notes. A hosted database and private provider keys are needed for production.
