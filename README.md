# SwiftParcel Courier Booking & Tracking System

React and Vite frontend, Express REST API, and MongoDB 8 with Mongoose. Use Node.js 22.12 or newer that is supported by Vite (validated with Node 24) and npm.

## Quick demo on Windows
Install Node.js 24 LTS. In PowerShell in this repository, run `git pull --ff-only` and then `node demo.cjs`.
Open the localhost URL printed in the terminal (normally port 3100). Keep the terminal open. It prints your customer, agent and admin email/password pairs on every startup.

The first run installs locked dependencies and builds the app. It uses a local MongoDB if available or downloads a real MongoDB server for this PC. Allow Internet access for the first setup. No Docker commands or manual account promotion are needed for the demo. The launcher keeps its database choice and credentials in the ignored `.swiftparcel` folder, uses a dedicated `swiftparcel_demo` database, and binds the app to loopback. For Compass use the demo database URI printed in the terminal. If the launcher previously selected a local MongoDB service, start that service again before relaunching.

### Demonstrate the workflow
1. Sign in as the customer. Book two parcels. Set one to 2 kg express and verify ₹135. Cancel the other from My parcels.
2. Sign out and sign in as the agent. Search for the first tracking ID, then advance it to in-transit, out-for-delivery and delivered. Close one hub and reopen it after checking the customer booking dropdown.
3. Sign in as admin to see parcel totals, delivery status and open hubs. Admin has read-only access. Sign back in as the customer to see the delivered badge and try the status filter.
4. Press Ctrl+C when finished. Run `node demo.cjs` from the same folder next time.

## Manual development setup

From the repository root, start MongoDB. With Docker:

```sh
docker run -d --name swiftparcel-mongo -p 127.0.0.1:27017:27017 mongo:8.0
```

On subsequent runs use `docker start swiftparcel-mongo`. An existing MongoDB instance or Atlas cluster also works when `MONGO_URI` points to it.

```sh
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste that random value into `JWT_SECRET` in the local root `.env` and set `MONGO_URI` if needed. The local file is ignored by Git.

```sh
cd backend
npm ci
npm run seed
npm start
```

In a second terminal from the repository root:

```sh
cd frontend
npm ci
npm run dev
```

Open the address Vite prints. It proxies `/api` to port 3000. To use another API origin or port, copy `frontend/.env.example` to `frontend/.env.local` and set `VITE_API_URL` to the full base ending in `/api/v1`.

For the production build and lazy-load demo, run `npm run build` then `npm run preview` from `frontend` with the API still running. In DevTools Network, disable cache, choose Slow 3G, and reload the login page. Filter for `AgentPanel`. The request appears after signing in as an agent, when the router enters `/agent`.

## Demo accounts and API

Register two accounts. Keep one as the customer. Promote the other directly in MongoDB, replacing the email with the second account's email:

```sh
docker exec -it swiftparcel-mongo mongosh swiftparcel
```

```js
db.Customer.updateOne({ email: 'agent@example.test' }, { $set: { role: 'agent' } })
```

Sign in again after changing the role so the next JWT contains it. For API testing, copy login's `data.token` to the Bearer Token field in Postman. Use an open hub's `_id` from the hub list. Parcel mutation routes accept the tracking ID or the database ID.

| Method | Path under `/api/v1` | Access and request body |
| --- | --- | --- |
| POST | `/auth/register` | Public · `name`, `email`, `password`, optional `phone` |
| POST | `/auth/login` | Public · `email`, `password` |
| GET | `/hubs` | Public |
| PATCH | `/hubs/:id` | Agent · omit body to toggle, or send `{"isOperational":true}` to set |
| POST | `/parcels` | Customer · `originHubId`, `destinationCity`, `weightKg`, `serviceType` |
| GET | `/parcels/my` | Customer · newest first, with origin hub name and city |
| PATCH | `/parcels/:id/cancel` | Owner · booked parcels only |
| PATCH | `/parcels/:id/status` | Agent · `status` must be the next delivery stage |

A 2 kg express booking costs ₹135. To demonstrate validation, book with `"originHubId":"invalid"` and otherwise valid fields to get a 400 CastError mapping, or register the same email twice to get 409. An example valid body is:

```json
{"originHubId":"REPLACE_WITH_OPEN_HUB_ID","destinationCity":"Surat","weightKg":2,"serviceType":"express"}
```

**Richardson Maturity Model, Level 2.** The API exposes resource-oriented URLs and uses HTTP methods and status codes to express operations and outcomes.
Level 3 would require hypermedia links or controls in the response bodies.

## Original exam build measurement (17dc386)

Measurements from Vite's production output with the same pages in both builds.

| Build | Main JS (kB) | Main gzip (kB) |
| --- | ---: | ---: |
| Eager agent import (commit `2d97750`) | 267.17 | 84.75 |
| Lazy agent import | 268.88 | 85.42 |

Vite emitted `AgentPanel-8Xyp_AOD.js` in the original exam build as a separate 0.26 kB chunk (0.21 kB gzip). The main bundle grew by 1.71 kB in this build after adding the dynamic import and its runtime support. Lazy loading defers the agent code, and this small panel provides too little code to offset that overhead.

## Cache timing and background processing

Three sequential pairs measured from the same local HTTP client in the cloud workspace. Each pair starts with an agent hub update to invalidate the cache. Timing is round-trip, in milliseconds. To collect the prescribed Postman evidence, repeat this sequence there and read the response time and `X-Cache` header for each request.

| Trial | MISS (ms) | HIT (ms) |
| --- | ---: | ---: |
| 1 | 4.37 | 1.16 |
| 2 | 2.73 | 1.40 |
| 3 | 3.37 | 1.89 |
| **Average** | **3.49** | **1.48** |

A HIT averaged 2.01 ms faster in this run because Express could return the cached hub list without querying MongoDB.

For one 2 kg express booking, Express logged `[POST] [/api/v1/parcels] [201] [9.37 ms]` between the notification start at `08:12:41.203Z` and completion at `08:12:43.204Z`. The listener awaits a timer, and the route returns after dispatching the event.

**Scaling to three instances**
Each instance has its own node-cache, so invalidating one copy leaves the other copies stale until their TTL expires.
Use a shared Redis key and invalidate it after a hub update so all instances read the same cache.
An in-process EventEmitter loses pending notification work if its instance exits. Use a durable queue with retries and idempotent workers.
Shared infrastructure keeps the API instances stateless and interchangeable behind the load balancer.

## Screenshot checklist for the report

1. **My parcels** with the status filter and cards showing distinct status badges. Include at least one express card.
2. **Postman booking** with request body and the 201 JSON response showing tracking ID, charge, and status.
3. **Postman error** with the 400 invalid-ID response or 409 duplicate-email response.
4. **Vite build output** showing the separate AgentPanel file, and **Chrome DevTools Network with Slow 3G** showing the agent chunk absent at login and requested on the agent route.
5. **Postman hub headers** showing MISS after a hub update and HIT on the immediately following GET.
6. **Backend terminal** with one matching notification start, booking 201 log, and notification completion in that order.
7. **MongoDB Compass or Atlas** with the `swiftparcel.Parcel` collection and a saved document visible.
