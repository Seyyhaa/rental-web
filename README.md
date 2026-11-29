# MotoKh Web

The independently deployable Next.js app includes the public marketplace, booking and checkout, renter history, shop operations and platform review. The app keeps the browser behind a same-origin proxy and stores the session only in an HTTP-only cookie. Set `APP_ORIGIN` and the five private backend URLs at runtime. Set `SESSION_SECURE=false` for HTTP on loopback only.

```sh
npm ci
npm run check
npm run build
npm run dev
```

Run `npm run e2e` against a seeded local stack. Install Chromium with `npx playwright install chromium`, or use an installed compatible Chromium executable with `MOTOKH_CHROME`. The app's visual components are maintained under `components/ui` with shadcn-compatible variants, Tailwind and app-owned tokens. Language, theme and display preferences are browser-local.

## Demo imagery

The imagery illustrates the synthetic catalog. Production listing images come from authorized Media uploads.

- Phnom Penh street hero by Monineath Horn. [Unsplash photo](https://unsplash.com/photos/a-group-of-people-riding-motorcycles-down-a-street-QTwVrBpJ7ew)
- Phnom Penh scooter street photo by Suzi Kim. [Unsplash photo](https://unsplash.com/photos/a-person-riding-a-motorcycle-down-a-street-Jb6DElsTuuw)
- White Vespa illustration by Phillip Flores. [Unsplash photo](https://unsplash.com/photos/a-vespa-scooter-is-parked-near-a-brick-wall-qTKGE9R3SYA)
- Trail bike illustration. [Unsplash photo](https://unsplash.com/photos/RKU4zSFitWM)
- Royal Enfield illustration by Prithivi Rajan. [Pexels photo](https://www.pexels.com/photo/4297503/)
