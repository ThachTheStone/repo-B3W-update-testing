# GoBox booking prototype

`/dashboard` and `/unknown-storage` share the new five-step screen. Home booking links retain the existing login guard.

1. Service and location: selecting warehouse drop-off reveals facilities directly below the service cards; selecting home pickup reveals pickup benefits in the same place. A facility is required before continuing with drop-off.
2. Space: five Home floor-area categories, illustrated by local SVGs, with volume input and air-conditioning choice. Catalog codes identify exact types; area, dimensions and volume come from the API without guessed fallback heights. Database dimensions remain unchanged; backend catalog updates are handled by the BE team. There is no custom-size card. The smallest capacity greater than or equal to the entered volume is recommended (previous capacity < input <= capacity). Non-positive/invalid inputs and volumes above the largest capacity have no recommendation; the customer confirms by selecting a preset card before continuing.
3. Contact details, duration, date and time. Calendar adapts the shadcn/ui DayPicker pattern with Vietnamese locale. Past dates are disabled. Duration discount badges are prototype copy from the supplied reference, not backend pricing rules.
4. Quote: warehouse details, price breakdown, deposit, total, promo and payment preferences. Drop-off shows a static quote immediately. Pickup requires a full address (10+ characters) and simulates a 700 ms shipping request. Editing the address invalidates the old quote and cancels pending results. GOBOX100 is the only demo promo. Now: card or QR/MoMo; Later: yellow COD notice.
5. Completion preview: confirmation layout and contact/email next steps. No claim of a real payment or sent email.

Draft state survives Back/Next inside this screen, but a reload starts a fresh booking. No reservation, payment or customer-profile mutation is sent. Pricing, tax, deposit, discount and shipping totals are fixtures in `src/data/bookingQuotePreview.js`, not formulas. All sizes, durations and addresses currently use the same illustrative quote. BE must supply authoritative quotes, validate promos, estimate transport, create reservations and confirm payment before real success/email states. There is no card-data collection or active payment QR in this frontend preview. Database is untouched.

Checks: `npm run build`; `node scripts/check-booking-flow.mjs` with Vite running on 5175 (isolated mocked API; tests both services and mobile layout).
