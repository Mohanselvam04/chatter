# Chatter — Telegram Clone Private Messenger (Web & Mobile Fullstack)

Sleek Midnight & Electric Cyan (`#0B0E14`, `#151921`, `#1E2430`, `#00E5FF`, `#6366F1`) private chat application inspired by Telegram. Includes full **Mobile Application (React Native / Expo)**, **Web Client (React + Vite + Tailwind)**, **Real-Time Backend (Node.js + Express + Socket.io)**, **MongoDB Chatter Collection**, and **Cloudflare R2 Object Storage & Password Recovery**.

---

## Architecture Overview

1. **User Data (MongoDB Chatter `users` Collection)**:
   - Stores user credentials, email, avatar accents, bio, and online presence in the `chatter` database (`users` collection).
2. **Chat & Media Data (Cloudflare R2)**:
   - Photos, videos, files, and chat history archives are stored in Cloudflare R2 under the `student-lib/chatter/` prefix.
   - Zero egress fees, high performance, and continuous real-time backup.
3. **Password Recovery (Cloudflare Verified)**:
   - Cryptographic 6-digit verification codes generated and verified through Cloudflare R2 (`auth/resets/{username}.json`).
   - Integrated into both Web and Mobile client interfaces.

---

## Complete Project Structure

```text
nexus-chat-fullstack/
├── README.md
├── backend/
│   ├── package.json
│   ├── .env                         # Configured with MongoDB & Cloudflare R2 credentials
│   ├── .env.example
│   ├── uploads/                     # Local fallback storage
│   └── src/
│       ├── server.js                # Express + Socket.io + Cloudflare startup
│       ├── config/
│       │   └── db.js                # MongoDB connection (chatter database)
│       ├── models/
│       │   ├── User.js              # MongoDB 'users' collection with reset tokens
│       │   ├── ChatRoom.js          # Channels, groups, and direct chats
│       │   └── Message.js           # Messages with text, photo, video, and file support
│       ├── services/
│       │   └── cloudflareService.js # S3 Client for Cloudflare R2 (media, chats, resets)
│       ├── routes/
│       │   ├── authRoutes.js        # Register, Login, Forgot Password via Cloudflare
│       │   ├── chatRoutes.js        # Rooms, history, reactions
│       │   ├── uploadRoutes.js      # Photos & Videos upload to Cloudflare R2
│       │   └── cloudflareRoutes.js  # R2 status, chat backup sync, and media streaming
│       └── socket/
│           └── socketHandler.js     # Real-time chat & async Cloudflare sync
├── frontend/                        # Web Client (Vite + React)
│   ├── package.json
│   ├── src/
│   │   ├── App.jsx                  # Telegram UI with Cloudflare sync & Forgot Password
│   │   └── services/socket.js
└── mobile/                          # Mobile Client (React Native + Expo)
    ├── package.json
    ├── app.json
    ├── App.js                       # Root mobile navigation & state
    └── src/
        ├── screens/
        │   ├── AuthScreen.js        # Sign In, Register & Cloudflare Forgot Password
        │   ├── ChatListScreen.js    # Folder tabs (All, Channels, Groups, Direct)
        │   └── ChatRoomScreen.js    # Live chat with Cloudflare sync & media sharing
        ├── components/
        │   ├── ChatHeader.js        # Telegram top bar with Cloudflare R2 status
        │   ├── MessageBubble.js     # Telegram bubbles with double ticks and R2 media
        │   ├── AttachmentPickerSheet.js # Photo/Video/File action sheet
        │   └── MediaViewerModal.js  # Full-screen photo lightbox & video playback
        └── services/
            ├── api.js               # REST client for MongoDB & Cloudflare endpoints
            └── socket.js            # Socket.io client for real-time mobile chat
```

---

## Configuration: MongoDB & Cloudflare R2

Your `backend/.env` is configured by copying `backend/.env.example` and supplying local or deployment secrets:

```env
PORT=4000
MONGODB_URI="mongodb://127.0.0.1:27017/chatter"
JWT_SECRET="replace-with-a-long-random-secret"
CLIENT_ORIGIN="http://localhost:5173"

# Cloudflare R2 Storage & Data Sync
CLOUDFLARE_R2_ACCESS_KEY_ID="<r2-access-key>"
CLOUDFLARE_R2_SECRET_ACCESS_KEY="<r2-secret-key>"
CLOUDFLARE_R2_ENDPOINT="https://<account-id>.r2.cloudflarestorage.com"
CLOUDFLARE_R2_BUCKET_NAME="student-lib"
CLOUDFLARE_R2_FOLDER="chatter"
CLOUDFLARE_R2_PUBLIC_URL=""
```

> Never commit real R2 credentials or JWT secrets. Rotate any credentials that were previously committed.

---

## Step-by-Step Running Instructions

### 1. Backend Server
```powershell
cd backend
npm run dev
```
Output confirms:
- `[Chatter] MongoDB Cluster Connected: 127.0.0.1/chatter`
- `☁️ Cloudflare R2 Object Store & Data Sync: ACTIVE (Bucket: student-lib, Folder: chatter)`

### 2. Frontend Web App
```powershell
cd frontend
npm run dev
```
Open `http://localhost:5173` in your browser.
- Click **Forgot Password?** to generate a Cloudflare reset code and update your password.
- Upload photos or videos to automatically store them in Cloudflare R2.
- Click **Sync R2** to archive chat history to Cloudflare.

### 3. Mobile App (Android / iOS)
```powershell
cd mobile
npm install
npm start
```
- Scan QR code with the **Expo Go** app on your physical phone, or press `a` for Android Emulator / `w` for Web.
- Test Sign In, Register, Forgot Password, and Photo/Video sharing with Cloudflare R2.
