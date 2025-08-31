# Villa Lia – spletna stran (v5: koledar + povpraševanje + SMS/e-mail)

## Kaj je novo
- Modal z **koledarjem (Litepicker)** in obrazcem za povpraševanje (izbira terminov; onemogočeni zasedeni dnevi).
- **Netlify Functions**:
  - `availability.js` — združi iCal koledarje iz Airbnb/Booking (ENV `ICS_URLS`) ali uporabi `data/blocked.json`.
  - `request-booking.js` — pošlje **SMS** (Twilio) lastniku (ENV `TWILIO_*`, `HOST_PHONE`) in **e-pošto** (SendGrid) gostu in lastniku (ENV `SENDGRID_API_KEY`, `FROM_EMAIL`, `HOST_EMAIL`). Vključen je izračun okvirne cene in **10% pologa**.
- Odsek: *Za potrditev rezervacije je potrebno predplačilo 10%.*

## Hitra objava (Netlify)
1. Ustvari nov Netlify site (lahko z **Drop** ali Git).  
2. V **Site settings → Environment variables** dodaj po potrebi:
   - `ICS_URLS` = `https://airbnb-ical-url,https://booking-ical-url` (neobvezno)
   - `HOST_PHONE` = `+386...`
   - `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`
   - `SENDGRID_API_KEY`, `FROM_EMAIL`, `HOST_EMAIL`
3. V **Functions** naj bo izvor `netlify/functions/` (Netlify to prepozna samodejno).  
4. Odpri URL strani, preveri koledar in oddaj testno povpraševanje.

## Ročni seznam zasedenih dni
- Uredi `data/blocked.json` in dodaj datume v obliki `"YYYY-MM-DD"`.

## Opomba o plačilu pologa (10%)
- Trenutno se polog **ne zaračuna samodejno**; funkcija pošlje obvestila, ti pa v potrditvenem e‑mailu posreduješ navodila za plačilo. Po želji lahko pripravim Stripe Checkout za 10% polog.

© Villa Lia Koper

## Stripe polog (10% — po potrditvi)
- V Netlify → Site settings → Environment variables dodaj:
  - `STRIPE_SECRET_KEY` = `sk_live_...` (ali test `sk_test_...`)
  - `DEPOSIT_PERCENT` = `10`
  - `DEPOSIT_AUTO_EMAIL_TO_GUEST` = `0` (če `1`, bo gost avtomatsko prejel povezavo za polog)
- Funkcija `request-booking.js` ustvari Stripe Checkout sejo in ti v e‑pošto/SMS doda povezavo za polog, ki jo lahko posreduješ gostu.

## iCal sinhronizacija (Airbnb/Booking)
- V `Environment variables` nastavi `ICS_URLS` na seznam iCal URL‑jev, ločenih z vejico.
- Funkcija `availability.js` zbere vse dogodke in zaklene zasedene dni v koledarju.
