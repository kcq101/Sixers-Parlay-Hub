# Parlay Hub TV — overlay proof of concept

A small Google TV app that draws a see-through parlay tracker over YouTube TV.
It reads the same `data/tonight.json` the website uses and the same free ESPN box score as `js/live.js`, so nothing new is needed on the site.

## Get the app

Every push to `tv/` builds a new copy here:
https://github.com/kcq101/Sixers-Parlay-Hub/releases/download/tv-latest/ParlayHubTV.apk

## One-time setup (from your Android phone, no computer)

1. **TV — turn on developer mode:** Settings → System → About → click *Android TV OS build* 7 times.
2. **TV — turn on wireless debugging:** Settings → System → Developer options → *Wireless debugging* on. Choose *Pair device with pairing code* and leave that screen up.
3. **Phone — install Bugjaeger** (free on the Play Store). Phone and TV must be on the same Wi-Fi.
4. **Phone — pair:** in Bugjaeger, tap the plug icon → *Pair* and type the IP, port and code the TV shows. Then connect to the TV.
5. **Phone — install the app:** download `ParlayHubTV.apk` from the link above, then in Bugjaeger use *Packages → Install APK* (the + button) and pick it.
6. **Phone — grant the overlay permission** in Bugjaeger's *Shell* tab:

   ```
   appops set com.kcq101.parlaytv SYSTEM_ALERT_WINDOW allow
   ```

   (From a computer it's `adb shell appops set com.kcq101.parlaytv SYSTEM_ALERT_WINDOW allow`.)

Updates: download the new APK and install it the same way. It installs over the old one, and the permission stays.

## The test (what the proof of concept needs to show)

Open **Parlay Hub TV** from the TV's apps row. The top line should say the permission is granted.

1. **Draws over YouTube TV:** *Start overlay — demo game* → *Open YouTube TV* → play any live channel. The card should stay in the bottom-right corner with the game visible behind and around it. The demo runs a fake game in about 4 minutes, with legs filling in, turning blue when close, green when they hit and red when they bust, then starts over.
2. **Remote still controls the game:** with the overlay up, use the remote's pause, back, channel and menu buttons in YouTube TV. They should all act on YouTube TV, not the overlay.
3. **See-through:** is the panel translucent over the picture? Is the text readable over a bright court?
4. **Positions:** go back to Parlay Hub TV → *Move overlay* (bottom-right → top-right → bottom ticker) → back to YouTube TV. Check each one.
5. **Stays alive:** leave it running through a whole quarter (or 15 minutes). Does the TV ever kill it?
6. **Live data:** *Start overlay — tonight's real parlay (live)*. Before tip it shows the matchup and tip time with every leg as ○; during a game it updates every 30 seconds from ESPN.
7. **Picture-in-picture comparison:** *Compare: picture-in-picture test*. It shrinks to a small window and opens YouTube TV. Note whether the window shows up at all, where it sits, and whether it's opaque.

Write down for each: worked / didn't / notes (a phone photo of the screen helps).

## Phone control

Whenever Parlay Hub TV has been opened, the TV runs a small control page on your home Wi‑Fi.
The app's screen (and its notification) shows the address, like `http://192.168.86.245:8080`.
Open it on your phone and add it to your home screen.

From the phone you can:
- turn it on as live or demo, turn it off, hide or show it, and switch to the next parlay
- set the size (small, medium, large) and compact mode (score, parlay and colored segments only)
- put it in any corner or the bottom ticker, and nudge it with the arrows
- set how see-through the panel is

The TV remembers your settings. Tip: reserve the TV's IP address in your router or the Google Home app so the address never changes.

## What's here

- `ControlServer.kt` + `res/raw/control.html` — the phone control page (port 8080).
- `OverlayService.kt` — the overlay window (`TYPE_APPLICATION_OVERLAY`, not focusable, not touchable, translucent) kept alive by a foreground service.
- `OverlayView.kt` — the graphics: corner card and bottom ticker.
- `Feeds.kt` — demo game and live ESPN data; ESPN parsing mirrors `js/live.js`.
- `PipActivity.kt` — the picture-in-picture comparison.
- `keystore/parlaytv-sideload.jks` — a throwaway signing key so each build installs over the last one. It's only for sideloading onto your own TV, never for the Play Store.

## Known limits

- Only shows over apps running on the Google TV itself (YouTube TV), not over another HDMI input.
- The remote can't operate the overlay while YouTube TV has focus. Moving or stopping it means going back into the app (later: control from the phone).
- Spread and moneyline legs show the Sixers' current margin; the bar is a rough "how comfortable" gauge.
