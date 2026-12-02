# Thermo – a modern eModul (TECH controllers) app for iPhone and Android

Expo SDK 58 · React Native · TypeScript · Expo Router. Talks directly to `https://emodul.eu/api/v1/`.

## Try it on your phone (no installs on your computer)

1. Put this folder in a GitHub repository.
2. On GitHub: **Code › Codespaces › Create codespace**. It opens VS Code in the browser and installs everything.
3. In the Codespace terminal run:
   ```
   npx expo start --tunnel
   ```
   (Say yes if it asks to install `@expo/ngrok`.)
4. Install **Expo Go** on your iPhone or Android phone and scan the QR code.
5. Tap **Try the demo account** (test / test), or sign in with your eModul account.

Edits you make in the Codespace appear on the phone straight away.

## Build a real app (own icon, no Expo Go)

One-time setup:
1. Create a free account at expo.dev, then **Account settings › Access tokens › Create**.
2. In GitHub: **Settings › Secrets and variables › Actions › New secret**, name `EXPO_TOKEN`.
3. In the Codespace run `npx eas-cli@latest init` once to link the project to your Expo account, and commit the change to `app.json`.
4. Change `com.example.thermo` in `app.json` to your own id, e.g. `com.yourname.thermo`.

Then: **Actions › Build app › Run workflow**.
- **Android:** choose `android` + `preview`. You get a download link (.apk) on expo.dev; open it on the phone to install.
- **iPhone:** needs the Apple Developer Program ($99/year). The first time, run `npx eas-cli@latest build -p ios --profile production`
  in the Codespace so Expo can set up your Apple certificates (it asks for your Apple ID). After that, use the workflow with
  `ios` + `production` + "Send to TestFlight", and install from the TestFlight app.

## What's in the app
- Sign in (session kept in the phone's secure storage), demo account
- Home: room cards, devices, pull to refresh, refresh every 30 s
- Room: drag dial with haptics, +/-, zone on/off, humidity, battery, window
- Heating mode: keep temperature, boost 1–8 h then back to schedule, off
- Rooms: rename (12 characters), icon, order (saved on the phone)
- Controllers: switch, set default ★, add a new one with its registration code
- System devices: units, signal, software, refresh from controller
- History: day / week / month charts from eModul statistics
- Alerts: last 30 days, tap to mark read

## Project layout
```
src/app/            screens (Expo Router: every file is a route)
  (tabs)/           Home, History, Settings
  zone/[id].tsx     room detail with dial
  mode/[id].tsx     heating mode sheet
  edit-room/[id]    rename + icon
  controllers.tsx   switch / default / add
  add-controller.tsx, devices.tsx, alerts.tsx, rooms.tsx, login.tsx
src/api/            eModul client, types, parsing
src/store/app.ts    app state (zustand)
src/components/     dial, room card, chart, UI pieces
src/theme/          colours
```

## Checks
```
npm run typecheck
npx expo export --platform ios --platform android   # full bundle test
```

## Not done yet
Schedules, controller menus (boiler / hot water settings), notification settings, account sign-up, widgets.
The alert list format isn't documented by eModul, so it's parsed loosely; check it on your account.
