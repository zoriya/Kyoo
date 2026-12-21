# <img width="32" src="./front/public/gh-icon.png" alt=""> Kyoo

Kyoo is a self-hosted media server focused on video content (movies, series & anime).

It aims to need as little maintenance as possible: no folder structure is required and you should never have to edit metadata by hand. Media not being scanned correctly (even with weird names) is considered a bug.

![Browsing Kyoo on Android TV](https://raw.githubusercontent.com/zoriya/kyoo/screen/demo-tv.webp)

## Getting started

- **[Installation](./INSTALLING.md):** How to install and start Kyoo, enable OIDC or hardware transcoding.
- **[Live demo](https://kyoo.zoriya.dev):** Try Kyoo with open source movies. Special thanks to the Blender Studio for making them available for all.
- **[Discord](https://discord.gg/E6Apw3aFaA):** Ask questions, talk about the development, features you would like or bugs you find.
- **[API documentation](https://kyoo.zoriya.dev/swagger):** Integrate Kyoo with other services or write your own scripts.
- **[Contributing](./CONTRIBUTING.md):** Issues and pull requests are welcome. We need you!

[![](https://discord.com/api/guilds/1216460898139635753/widget.png?style=banner2)](https://discord.gg/zpA74Qpvj5)

## Features

### Library

- **No folder structure:** Bad naming, everything in the same directory, weird anime names: everything works out of the box.

- <details>
  <summary><b>Manual bulk remap:</b> bad mapping can still happen with some files but fixing the issue should be seamless and fast.</summary>

  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/zoriya/kyoo/screen/demo-match-dark.webp" />
    <img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/demo-match-light.webp" alt="Matching unidentified files to a series, with absolute episode numbers converted to seasons" />
  </picture>

  </details>

- <details>
  <summary><b>Filters & search:</b> All the filters/sorts that you would expect.</summary>

  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/zoriya/kyoo/screen/browse-dark.webp" />
    <img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/browse-light.webp" alt="Browse" />
  </picture>

  </details>

- <details>
  <summary><b>Watchlist & history:</b> Resume where you left, mark as planned etc etc</summary>

  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/zoriya/kyoo/screen/profile-dark.webp" />
    <img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/profile-light.webp" alt="Profile, history & watchlist" />
  </picture>

  </details>

### Playback

- **Dynamic transcoding:** Transcode to any quality with automatic quality switching based on your network (ABR), even when playing the original quality.
- **Hardware acceleration:** Transcode with VA-API (Intel, AMD), QSV (Intel) or NVENC (Nvidia), see [INSTALLING.md](./INSTALLING.md#hardware-acceleration).
- **VLC-backed player:** On Android (and Android TV), VLC is used when ExoPlayer can't play a video or to render ASS subtitles.
- **Downloads & offline:** Download videos to watch them without internet access. Your progress is synced the next time your device goes online, and you can even cast downloaded files.

- <details>
  <summary><b>Video preview thumbnails:</b> as you would expect.</summary>

  <img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/tv-player.webp" alt="Seeking with preview thumbnails on Android TV" />

  </details>

- <details>
  <summary><b>Intro/credits detection:</b> Intros & credits are detected with audio fingerprinting (or chapter titles) and can be skipped automatically.</summary>

  <img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/player-skip.webp" alt="Skip intro button" />

  </details>

- <details>
  <summary><b>Subtitles:</b> PGS/VOBSUB and SSA/ASS are supported, using the video's embedded fonts when available. Even on web & Chromecast.</summary>

  <img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/player-tracks.webp" alt="Audio & subtitles picker" />

  </details>

### Server

- **Helm chart:** Deploy Kyoo to your Kubernetes cluster with the [official Helm chart](./chart). Multiple replicas are a WIP.

- <details>
  <summary><b>OIDC:</b> Login via any oidc provider (authentik, pocketid, google...), see <a href="./OIDC.md">OIDC.md</a>.</summary>

  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/zoriya/kyoo/screen/login-dark.webp" />
    <img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/login-light.webp" alt="Login page with an OIDC provider" />
  </picture>

  </details>

## Clients

- [x] Web
- [x] Android
- [x] Android TV
- [x] Chromecast

Kyoo is being developed by one person only, as such only a few clients are available. If you want to see more please contribute ; the front is written in react-native so maintaining more clients isn't a huge burden but adapting the code so the native experience is good still takes time.

## Third parties apps / plugins

Kyoo is a micro-service based app, each service is responsible for one thing and exposes it via an api + broadcast messages/events. Anyone can make add features or automations by using those apis and an api-key (that you can create via the front or via config). For example, kyoo's scanner is made using this pattern.

If you ever want to make something but feel like you're missing an api/message, make an issue or send a discord message so we can fix this!

## Tour

### Web

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/zoriya/kyoo/screen/demo-home-dark.webp" />
  <img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/demo-home-light.webp" alt="Browsing the home page and searching for a series" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/zoriya/kyoo/screen/demo-details-dark.webp" />
  <img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/demo-details-light.webp" alt="Switching seasons of a series" />
</picture>

### Android TV

![Seeking with preview thumbnails on Android TV](https://raw.githubusercontent.com/zoriya/kyoo/screen/tv-player.webp)

<table>
  <tr>
    <td><img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/tv-home.webp" alt="Android TV home" /></td>
    <td><img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/tv-details.webp" alt="Android TV series details" /></td>
  </tr>
</table>

### Mobile

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/zoriya/kyoo/screen/demo-mobile-dark.webp" />
    <img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/demo-mobile-light.webp" alt="Browsing Kyoo on Android" width="300" />
  </picture>
  &nbsp;&nbsp;
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/zoriya/kyoo/screen/mobile-dark.webp" />
    <img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/mobile-light.webp" alt="A movie's page on Android" width="300" />
  </picture>
</p>

### More screens

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/zoriya/kyoo/screen/home-dark.webp" />
  <img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/home-light.webp" alt="Home" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/zoriya/kyoo/screen/serie-dark.webp" />
  <img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/serie-light.webp" alt="A series' page" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/zoriya/kyoo/screen/movie-dark.webp" />
  <img src="https://raw.githubusercontent.com/zoriya/kyoo/screen/movie-light.webp" alt="A movie's page" />
</picture>

## Translations

If Kyoo is not available in your language, you can add translations easily on [Weblate](https://hosted.weblate.org/engage/kyoo/).

[![Translation status](https://hosted.weblate.org/widget/kyoo/kyoo/multi-auto.svg)](https://hosted.weblate.org/engage/kyoo/)

## Contributing and LLMs

You are free to use AI assistance to contribute to Kyoo but please keep interactions humans-written. I don't wanna read slopesque issues, pr or security reports that pretends to be human-written. Describe things with your words and if you really need, quote your clanker explicitly.

You should own the code you PR and make normal-sized PRs, i'm still reading every line of code and will not spend 2h reviewing an llm made pr.

<!-- vim: set wrap: -->
