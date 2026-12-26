# Care Connect

Care Connect is a health equity app created with React Native and Expo Go by Hansika Balanarayanan and Sahasra Rao for the 2025 Congressional App Challenge.

## What is here
| Folder | What it is |
|---|---|
| `src/` | The phone app, in English, Spanish, French, Russian, Arabic and Chinese |
| `backend/` | The search server the app talks to |
| `shared/finder.js` | The search itself: plain words, typos, cities and ZIP codes, in all six languages |
| `web/` | The clinic finder as a web page. No server needed: any static host works |

## Run it
```
npm install && (cd backend && npm install)
npm test                          # search, languages and server
cd backend && npm start           # server on port 8888
npm run expo:start                # phone app, in another window
node web/build.js                 # refresh the web page's data
cd web && python3 -m http.server  # open http://localhost:8000
```

## About the listings
They come from the public NPPES provider registry, saved in October 2025: 2,039 providers and clinics that practice in North Carolina. That is only a part of the state. The registry does not say who takes Medicaid or Medicare or who has interpreters, so the app never claims it. Street addresses are shown for organizations only.

To record interpreters or insurance after confirming with a clinic, start the server with `CARECONNECT_ADMIN_KEY` set and send that key as `x-admin-key` with `PATCH /providers/<npi>`.
