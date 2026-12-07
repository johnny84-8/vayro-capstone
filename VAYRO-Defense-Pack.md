# VAYRO Capstone Defense Pack

## Suggested presentation plan

- **Length:** about 8–10 minutes, then questions.
- **Speakers:** six. Use the speaker labels below and replace them with your names.
- **Story:** problem → users → architecture → service booking demo → other sections → current status.
- **Be precise:** the local MySQL connection and Expo web build were checked. The app is not deployed on Vercel yet. Live Paystack payments are not enabled until the production database and account keys are configured.

## Slide order and speaker assignments

1. VAYRO — Speaker 1
2. Project purpose — Speaker 1
3. Users and project scope — Speaker 2
4. System architecture — Speaker 3
5. Services and booking — Speaker 4
6. Market, Events and Opportunities — Speaker 5
7. Requests, communication and payment — Speaker 5
8. Current status and next steps — Speaker 6
9. Thank you / Questions — Speaker 6

## Word-for-word speaker script

### Speaker 1 — Slides 1 and 2

**Slide 1 — VAYRO**

> Good morning. We are presenting VAYRO, our capstone mobile application. VAYRO brings services, events, products, and opportunities into one platform. We will explain the problem and our design, demonstrate the main Buyer and Seller flow, and finish with what is ready and what still needs to be done before a public launch.

**Slide 2 — Project purpose**

> People looking for a service, an event, a product, or a job lead may have to search in several separate places. That can make discovery and follow-up harder. Our aim is to make one place where people can discover an offering, review its details, and connect with the person offering it. The prototype brings together Services, Events, Market, and Opportunities.

**Handoff:** “Speaker 2 will explain who uses VAYRO and what each side can do.”

### Speaker 2 — Slide 3

**Slide 3 — Users and project scope**

> VAYRO has two main experiences. A Buyer browses listings, requests a service booking or product order, communicates after acceptance, and tracks progress. A Seller publishes services or products, manages incoming requests, communicates with the Buyer, and reviews transaction history. The main journey is: discover, review details, request, wait for acceptance, track, and complete. Events and Opportunities add more things for people to discover.

**Handoff:** “Speaker 3 will show how the app, backend, and database connect.”

### Speaker 3 — Slide 4

**Slide 4 — System architecture**

> The mobile app is built with Expo and React Native, so the same app project targets Android and iOS; there is also a web preview for this demonstration. The app sends requests to a Node.js API. The API handles account and listing requests and stores application data in MySQL. Passwords are stored as secure hashes. The payment code is designed to ask Paystack to initialize and verify a transaction through the backend. For a public deployment, the local database must be replaced with a hosted database and the production settings must be added securely.

**Handoff:** “Speaker 4 will demonstrate the Services flow, starting with the Seller’s listing.”

### Speaker 4 — Slide 5 and Services demo

**Slide 5 — Services and booking**

> These four service examples show the kind of price guides VAYRO can display: home cleaning at NGN 8,000, barbing at NGN 2,500, home lessons from NGN 25,000 to NGN 30,000 negotiable, and personal fitness training from NGN 45,000 to NGN 50,000. The Seller offering a service publishes it under their own account, so the booking request goes to that Seller. The Buyer requests a time. Once the Seller accepts, both sides can communicate and track progress. We chose to collect payment through VAYRO after the service work is complete.

**Demo cues — use fake demo accounts and data:**

1. Show the Seller account and its service listing.
2. Switch to the Buyer account and open the same service.
3. Request a booking and show the request in Bookings.
4. Switch back to the Seller and accept the request.
5. Show the accepted status and message or progress view.
6. Explain that you are not making a real payment during the demonstration.

**Handoff:** “Speaker 5 will show the other sections and how product orders are followed.”

### Speaker 5 — Slides 6 and 7

**Slide 6 — Market, Events and Opportunities**

> Market lets people browse product listings. Sellers can manage orders, and Buyers can track delivery and rate a product after receiving it. Events brings event listings and fixed calendar dates together, including Christmas Eve on December 24, Christmas on December 25, Boxing Day on December 26, and New Month on the first day of each month. Opportunities supports Jobs, Internships, and Gigs, with listing information such as organization, location, pay, requirements, and deadlines. Connecting event ticketing companies is future work, not a completed integration.

**Slide 7 — Requests, communication and payment**

> For Services, the Seller accepts first, then both sides communicate and follow the booking until the work is complete. The Buyer pays through VAYRO after the service. For Market, the Seller accepts the order, then the order and payment status can be followed through delivery. The backend is designed to verify Paystack payments before marking them as paid. Live checkout is not active in this presentation because VAYRO still needs a hosted production database and the account holder’s Paystack keys. We will not claim that a real charge has been made.

**Handoff:** “Speaker 6 will summarize what we checked and what remains before launch.”

### Speaker 6 — Slides 8 and 9

**Slide 8 — Current status and next steps**

> We checked that the Expo web build completes, the backend JavaScript passes syntax checks, and the local MySQL connection works. These checks confirm our local development setup; they do not replace full production testing. The project is in a private GitHub repository, and Vercel is prepared, but the app has not been launched publicly. Before launch, we need a hosted MySQL database, secure Vercel environment settings, Paystack setup by the responsible account holder, and end-to-end checks on the deployed app.

**Slide 9 — Closing**

> To conclude, VAYRO brings services, events, products, and opportunities into one discovery experience. Our prototype shows how Buyers and Sellers can connect and follow a request. We have a working local development foundation and a clear list of steps before public launch. Thank you for listening. We are ready for your questions.

## Likely questions and short answers

**What problem does VAYRO solve?**

It brings several kinds of discovery—services, events, products, and opportunities—into one app and gives people a way to follow accepted requests.

**How does a service booking reach the right Seller?**

The Seller publishes the service under their own account. A Buyer’s request is attached to that listing and goes to its Seller.

**Why is service payment after the work is finished?**

That is the agreed Services flow. It avoids charging the Buyer before the provider has completed the work.

**Is Paystack live?**

The backend contains payment initialization and verification logic, but live checkout is not enabled. Production requires a hosted database and Paystack credentials configured securely by the responsible account holder.

**Is VAYRO deployed on Vercel?**

Not yet. The project configuration is prepared, but the local MySQL database cannot serve a public Vercel app. A hosted MySQL database and production environment settings are needed first.

**What did you test?**

We checked the Expo web build, backend syntax, and local MySQL connectivity. Full production end-to-end testing remains to be done after deployment setup.

**Why use MySQL?**

VAYRO has related records—accounts, listings, bookings, orders, messages, and transactions—so a relational database suits the way those records connect.

**What is future work?**

Hosted production database setup, live payment configuration and testing, deployment, broader end-to-end testing, and integrations with event-ticket booking companies.

## Rehearsal and demo checklist

- Agree on speaker order and replace “Speaker 1–6” with your names.
- Keep each person to their section and practice the handoff sentence.
- Before the panel arrives, start MySQL, then start the backend in one terminal:

  ```powershell
  cd "C:\Users\USER\Desktop\CLASS WORK1\vayro-preview\backend"
  npm.cmd start
  ```

- In a second terminal, start the Expo web app:

  ```powershell
  cd "C:\Users\USER\Desktop\CLASS WORK1\vayro-preview\frontend"
  npm.cmd run web
  ```

- Use the URL Expo prints. Confirm the app can reach the local API and MySQL before the defense.
- Pre-create fake Buyer and Seller demo accounts and one Seller service listing. Do not use real passwords or personal information on the projector.
- Check whether the local Market demo products appear before promising a product demo.
- Keep screenshots ready in case the live connection fails. If it fails, explain the local setup honestly and use the screenshots; do not call the public deployment or live payments complete.
- Do not show `.env` files, database passwords, or Paystack keys on screen.
