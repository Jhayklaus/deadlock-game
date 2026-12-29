# MAFIEUX

**MAFIEUX** (FKA Trust-No-One) is a browser-based, real-time social deduction game inspired by Mafia and Werewolf. Players are randomly assigned roles and must work together (or deceive one another) to win. The game features a host-authoritative architecture with real-time communication powered by Socket.IO.

## 🎲 Game Modes

| Mode | Players | What it is |
|---|---|---|
| **Mafieux** — Classic Mafia | 7–20 | The original. Secret roles, night kills, trials and lynchings. |
| **Word Impostor** | 5–15 | Crewmates share a secret word. The impostor knows only the category. |
| **Undercover** | 6–12 | Two near-identical words, and one player with no word at all. |
| **Frequency Spy** | 5–12 | Everyone shares a secret number on a spectrum. One spy is far off. |
| **Deadlock** — Station Crisis | 5–12 | Walk a dead space station, repair it, find the bodies, and work out who is leaving them. |

Every mode has a built-in walkthrough that explains its rules, shown
automatically the first time you play it.

### Playing Deadlock

Deadlock is played live: you steer your own character around the station and only
see what is in your line of sight. There are two maps, **Meridian Station** and
**Harmattan Outpost**, and the host picks one in the lobby or leaves it to chance.

| | Keyboard | Touch |
|---|---|---|
| Move | `W A S D` / arrows | Drag on the left half |
| Use a console, repair, or the emergency button | `E` / `Space` | Use |
| Report a body | `R` | Report |
| Watch the security cameras | `E` at the screens | Watch |
| Microphone, if voice is set up | `N` | Mic |
| Station map | `M` / `Tab` | Map |
| Your role's own ability | `F` | Named after it |
| Kill (Impostors), shoot (Sheriff) | `Q` | Kill, Shoot |
| Vent (Impostors, Engineer) | `V` | Vent |
| Impostor: lights, doors, reactor | `1` `2` `3` | Sabotage map |

| Side | Roles |
|---|---|
| Crew | Crew, Engineer, Medic, Tracker, Sheriff |
| Neutral, wins alone | Jester, Scavenger |
| Impostors | Impostor, Mimic, Cleaner |

The host sets each special role to Off, Maybe or Always in the lobby. What they
all do, how the mode works, and how to add another map or role is in
[docs/deadlock-live-station.md](docs/deadlock-live-station.md).

## 🎵 Music

Every game has a soundtrack of its own, which follows what is happening:

| Game | Sounds like | Changes when |
| :--- | :--- | :--- |
| Classic Mafia | Sneaky jazz, and a lullaby at night | Night falls, somebody is found dead, somebody goes on trial |
| Word Impostor | A game show played on marimbas | The vote opens, the Impostor gets a last guess |
| Undercover | A spy film: twangy guitar and whistling | The vote opens, somebody is caught |
| Frequency Spy | Late-night radio, with a morse key | The vote opens, somebody goes off the air |
| Deadlock | A station that is not quite right | The lights fail, the reactor melts down, a body is reported |

Nothing is sampled: each track is written as code in [`scripts/music`](scripts/music).
What plays when, and how loud, is in [`src/data/soundtracks.ts`](src/data/soundtracks.ts).

## 🎮 Game Overview

In **MAFIEUX**, players are divided into two main factions: the **Town** and the **Mafia**.
- **Town:** Must identify and eliminate the Mafia members before they take over.
- **Mafia:** Must eliminate the Town members while keeping their identities secret.
- **Neutral Roles:** Special roles with their own unique winning conditions (e.g., Serial Killer, Jester).

The game cycles through **Day** and **Night** phases:
- **Night:** Special roles perform actions (Kill, Save, Investigate).
- **Day:** All players discuss and vote to eliminate a suspect.

## ✨ Key Features

- **Real-time Multiplayer:** Seamless communication using Socket.IO.
- **Role-Based Mechanics:** 18 roles — Detective, Doctor, Bodyguard, Vigilante, Mayor, Medium, Escort, Veteran, Lookout, Spy, Framer, Serial Killer, Jester, Survivor, Executioner, Witch and more.
- **Trials:** The accused gets a defense window, then the town votes guilty, innocent or abstain. A tie acquits.
- **Night Tasks:** Players with no night action get a short minigame instead of watching a timer. Meet the town's quota and discussion runs longer the next day.
- **Dynamic Game Phases:** Lobby, Role Assignment, Night, Day Discussion, Voting, Trial, and Elimination Reveal.
- **Host Migration:** If the host closes their tab, a surviving player takes over and the game continues.
- **Reconnection:** A dropped connection is recovered rather than survived. The player is put back in their room, told what they missed, and handed their own secret again — see Connection Model below.
- **Invite Links:** Every mode has its own URL. Share `/deadlock/4F2K9Q` and players land in the right game with the code already filled in — no picking a mode by hand, no wrong-room mistakes.
- **Chat Systems:**
  - **Global Chat:** For public discussion.
  - **Mafia Chat:** Private channel for Mafia members.
  - **Whisper System:** Private messaging between players.
  - **Dead Chat:** For eliminated players (and the Medium).
- **A Cast of Its Own:** Every player picks a face from twenty toy suspects, every role has its own figure, and each game is a room in its own colour. All of it is modelled and rendered from code in [`scripts/art`](scripts/art/README.md).
- **Mobile-First Design:** Responsive UI with specialized mobile chat drawers and optimized layouts.
- **Host Controls:** Kick players, add bots, and customize game settings.
- **Watch Instead of Play:** The host can sit a game out and see all of it: every role, every move and every vote, in any mode. It works with nothing but bots in the room.
- **Smart AI Bots:** Intelligent bots powered by LLMs (Gemini/DeepSeek) that converse, vote, and perform night actions based on their role and personality.

## 📡 Connection Model

Worth understanding before changing anything in `server/index.js` or
`src/lib/network.ts`, because the failure modes here are quiet ones.

Game authority lives in the **host's browser**. The Node server is a relay: it
routes direct messages by user id and broadcasts to a Socket.IO room named
after whoever opened it.

Four things make that survivable:

1. **Room membership is keyed by user, not socket.** A reconnect arrives as a
   brand new socket, and Socket.IO room membership belongs to the socket that
   joined. Tracking rooms by socket id alone meant a player who blipped stayed
   registered — direct messages still reached them, so they looked online —
   while every broadcast silently passed them by. Since `GAME_START` is a
   broadcast, the visible symptom was a player stuck on the lobby screen for
   the rest of the game.

2. **The host re-states everything on reconnect.** Every message is one-shot,
   so anything sent while a player was away is gone. When a socket comes back,
   the server asks the host to run `sendCatchUp()` for that player: public
   state, the current phase and its deadline, and their own private assignment
   (role, word, number, tasks). Add a new piece of private per-player state and
   it belongs in `sendCatchUp` too, or it will not survive a dropped Wi-Fi.

3. **A blip is not a departure.** Disconnects wait out a grace period before
   the irreversible parts — handing the game to a new host, dropping someone
   from the room. A deliberate exit sends `leave_room` and skips the wait; a
   kick sends `evict_member`, without which a kicked player could refresh their
   way back in.

4. **Phase timers do not trust the tab.** Transitions are scheduled with
   `setTimeout` in the host's browser, and browsers throttle background tabs to
   roughly one timer a minute — a locked phone suspends them outright. A
   watchdog re-checks the deadline against wall time every few seconds and on
   tab wake, so the host glancing away no longer freezes the game for everyone.

### Cold starts

The relay is a long-lived Node process, so it cannot run on serverless
functions that recycle connections — it needs a host that keeps a socket open
for the length of a game (Render, Railway, Fly, a VPS). On a free tier that
sleeps when idle, the first player after a quiet spell waits out a cold start.
Two ways to avoid it:

- Set the `RELAY_HEALTH_URL` repository variable and the included
  `.github/workflows/keep-warm.yml` pings `/api/health` every 10 minutes.
- Or pay for a tier that does not sleep, which is the better answer once the
  game gets real use.

Either way the app no longer waits silently: the join is retried for about
15 seconds and the header says "Waking the server" while it does.

## 🤖 Smart AI Integration

MAFIEUX now features intelligent bots that go beyond random actions:
- **Natural Language Processing:** Bots chat naturally in Global, Mafia, and Dead channels.
- **Context Awareness:** They read the chat history and game events to make informed decisions.
- **Personality System:** Each bot has a unique personality (e.g., Aggressive, Analytical, Chaotic).
- **Role-Playing:** Bots understand their roles (Town, Mafia, Neutral) and act/speak accordingly.
- **Typing Indicators:** Real-time feedback when bots are "typing" a response.

## 🛠️ Tech Stack

This project uses a modern web development stack:

### Frontend
- **Framework:** [React](https://react.dev/) + [Vite](https://vitejs.dev/)
- **Styling:** [Tailwind CSS](https://tailwindcss.com/) + [clsx](https://www.npmjs.com/package/clsx) / [tailwind-merge](https://www.npmjs.com/package/tailwind-merge)
- **State Management:** [Zustand](https://github.com/pmndrs/zustand)
- **Icons:** [Lucide React](https://lucide.dev/)
- **Type:** [Rammetto One](https://fonts.google.com/specimen/Rammetto+One) for titles, [Gabarito](https://fonts.google.com/specimen/Gabarito) for everything else
- **Art:** 3D, rendered with [Blender's Python module](https://pypi.org/project/bpy/)
- **Language:** TypeScript

### Backend
- **Runtime:** Node.js
- **Server:** Express.js
- **Real-time Engine:** [Socket.IO](https://socket.io/)
- **AI:** Google Gemini / DeepSeek (via OpenAI SDK)

## 🚀 Getting Started

Follow these steps to set up the project locally.

### Prerequisites
- Node.js (v18 or higher recommended)
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/mafieux.git
   cd mafieux
   ```

2. **Install Frontend Dependencies**
   ```bash
   npm install
   ```

3. **Install Backend Dependencies**
   Navigate to the server directory and install dependencies:
   ```bash
   cd server
   npm install
   cd ..
   ```

4. **Environment Configuration**
   Create a `.env` file in the `server` directory. **Every key here is
   optional** — the game runs without any of them.

   ```env
   PORT=3001

   # Optional: smart AI bots. Without it, bots use built-in behaviour.
   DEEP_SEEK_API_KEY=your_deepseek_key_here

   # Optional: in-app voice chat. Without these, voice is simply not offered.
   LIVEKIT_URL=wss://your-project.livekit.cloud
   LIVEKIT_API_KEY=your_livekit_key
   LIVEKIT_API_SECRET=your_livekit_secret
   ```

   Check what the server has enabled at any time:
   ```bash
   curl http://localhost:3001/api/health
   # {"ok":true,"ai":"ready","voice":"ready"}
   ```

### 🎙️ In-App Voice (optional)

With LiveKit credentials configured, the game routes voice itself rather than
sending players to an external call. Because the game controls the audio, the
phase rules are **enforced** rather than agreed:

| Phase | Who can speak |
|---|---|
| Day / voting / verdict | Every living player, in the Town channel |
| Night | Mafia only, in their own channel — nobody else has a mic |
| Trial defense | The accused alone. Everyone else listens |
| Deadlock, out on the station | Everyone, but you only hear the people near you. Walls muffle them |
| Any phase, if dead | The Dead channel, never audible to the living |
| Watching host | Hears what the town hears. Can talk before and after the game |

Each channel is a separate LiveKit room, and tokens are minted from the host's
authoritative game state — so a client cannot talk its way into the Mafia's
night channel. Players always join muted.

Get free credentials at [livekit.io](https://livekit.io), or self-host with
their Docker image. The free plan stops at 5,000 connected minutes a month, which
is about 30 games of eight people for twenty minutes; see
[their pricing](https://livekit.com/pricing). If you would rather not run
voice at all, the host can paste a Meet/Zoom/Discord link in the lobby instead
and everyone gets a Join button.

### Running the Project

You need to run both the frontend and backend servers.

1. **Start the Backend Server**
   Open a terminal and run:
   ```bash
   cd server
   npm start
   ```
   The server will start on port 3001 (default).

2. **Start the Frontend Development Server**
   Open a new terminal window and run:
   ```bash
   npm run dev
   ```

### 🔗 Invite Links

Each mode lives at its own path, and the lobby's **Copy invite link** button
produces one with the room code appended:

| Mode | Link |
| --- | --- |
| Classic Mafia | `/classic/4F2K9Q` |
| Word Impostor | `/impostor/4F2K9Q` |
| Undercover | `/undercover/4F2K9Q` |
| Frequency Spy | `/frequency/4F2K9Q` |
| Deadlock | `/deadlock/4F2K9Q` |

Dropping the code (`/deadlock`) gives a link that just opens that mode, ready
to host or join.

**Hosting note.** These are real paths, so the static host has to serve
`index.html` for unknown paths or the links 404. Config for the common hosts
ships in the repo — `vercel.json` for Vercel, `public/_redirects` for Netlify
and Cloudflare Pages — and `vite dev`/`vite preview` already do it.

On a host that cannot rewrite (GitHub Pages, a plain bucket), build with:

```bash
VITE_INVITE_LINK_STYLE=hash npm run build
```

Links then take the form `/#/deadlock/4F2K9Q`, which needs no server config.
Both shapes are always accepted on the way in, along with
`?mode=deadlock&room=4F2K9Q`; this setting only decides which one the Copy
button hands out.

## 📖 How to Play

1. **Host a Game:** Create a lobby, then hit **Copy invite link** and send it to friends — it carries both the mode and the room code. The code on its own still works for anyone typing it in.
2. **Join a Game:** Enter a Room ID to join an existing lobby.
3. **Setup:** The host can configure game settings (role counts, phase durations) and add bots if needed.
4. **Start:** Once everyone is ready, the host starts the game. To see how the bots play, switch the lobby from **Play** to **Watch**, add bots, and start.
5. **Night Phase:** Special roles act — the Mafia pick a target, the Doctor
   protects, the Detective investigates, the Escort blocks, the Veteran can go
   on alert. Everyone else gets a quick task to pass the time.
6. **Day Phase:** Discuss who the Mafia might be.
7. **Voting:** The leading candidate goes on trial, defends themselves, and the
   town returns a verdict. (Hosts can turn trials off for a faster game.)
8. **Win:** The game ends when one faction meets their win condition.

> **Night order matters.** Roleblocks land before the actions they cancel,
> frames before the investigations they corrupt, and protection before the
> attacks it absorbs — so an Escort blocking the Doctor lets the Mafia kill
> through, and a Framer's mark reads as Mafia however innocent they are.

## 🤝 Contact

If you have any questions, feel free to reach out!

**Email:** [jamiumoyosore02@gmail.com](mailto:jamiumoyosore02@gmail.com)
