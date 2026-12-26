# APEX — Full-Stack 3D Open World & Multiplayer Racing Game

Real-time Node.js + Express + Socket.IO multiplayer server paired with the Three.js 3D coastal Grand Prix & open-world city racing client.

## Features
- **Real-time Multiplayer Server (`server.js`)**: Room codes, live position/heading/speed/nitro/brake sync over WebSockets (Socket.IO), and join/leave notifications.
- **Persistent Database (`data/leaderboard.json`)**: Saves global lap records (`/api/leaderboard`) and player career profiles/cash/upgrades (`/api/profile/:id`).
- **3D Client (`public/index.html`)**:
  - **Career (Open World City)**: Drivable coastal metropolis with glass skyscrapers, central parks with fountains, mountains, shoreline, moving traffic, and glowing mission beacons.
  - **Race (Coastal Circuit)**: 3-lap Grand Prix circuit with elevation changes, curbs, guardrails, and clearcoat supercars.
  - **Garage Upgrades**: Spend earned Career Cash on Engine, Grip, and Nitro upgrades.
  - **Settings & Quality**: Live graphics quality switcher (`Low` / `Medium` / `High` / `Ultra`), dynamic Sunset/Noon/Night lighting with real player headlight beams, audio volume, and steering sensitivity.

## Run Locally (3 Steps)
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the server:
   ```bash
   npm start
   ```
3. Open your browser at:
   `http://localhost:3000`

Open a second browser tab (or another device on your local network using your computer's LAN IP) to race real players live in the same room!
