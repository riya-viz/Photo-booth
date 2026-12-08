# 2 Cities Photobooth 📸

A long distance photobooth: **4 poses, 1 song, 2 cities.**
You take 4 black & white poses on the left half of a photo strip while a YouTube song plays. You get a **room code**, your partner enters it (or opens the link) in their city and fills the right half. Then both of you can save the finished strip.

Works on Mac, Windows, iPhone and Android (Safari + Chrome).

## Tech
- **Next.js 15** (frontend + API routes in one project)
- **MongoDB Atlas** (free) stores the rooms
- **YouTube IFrame Player API** plays the song from a pasted link
- **Vercel** for deploy (free)

## Folder structure
```
app/
  page.js                 → home (create a room / join with code)
  b/[id]/page.js          → room page, e.g. /b/K7P4XM
  api/booths/route.js     → POST: create room, returns 6-char code
  api/booths/[id]/route.js→ GET: load room, PATCH: partner adds their half
  layout.js, globals.css
components/
  Booth.js                → whole booth UI: camera, countdown, strip, share
  YouTubePlayer.js        → YouTube player (play / fade out)
lib/
  strip.js                → canvas drawing, B&W filter, capture
  youtube.js              → turns any YouTube link into a video id
  room.js                 → room code generator (no 0/O/1/I/L)
  mongodb.js, validate.js
```

## 1. Run it on your laptop (VS Code)
1. Install **Node.js 20+** from nodejs.org.
2. Open this folder in VS Code → open the terminal (Ctrl + `).
3. Install packages:
   ```bash
   npm install
   ```
4. Make a free database:
   - Go to **mongodb.com/atlas** → sign up → create a **free M0 cluster**.
   - **Database Access** → add a user + password.
   - **Network Access** → Add IP → **Allow access from anywhere (0.0.0.0/0)** (needed for Vercel).
   - **Connect → Drivers** → copy the connection string.
5. Copy `.env.example` to a new file called `.env.local` and paste your string:
   ```
   MONGODB_URI=mongodb+srv://youruser:yourpassword@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   MONGODB_DB=photobooth
   ```
6. Start it:
   ```bash
   npm run dev
   ```
   Open **http://localhost:3000**. The camera works on localhost.

> Testing on your iPhone: the camera only works on **https**, so `http://192.168.x.x:3000` will NOT open the camera on a phone. Deploy to Vercel (step 2) and test on the phone with the vercel.app link.

## 2. Deploy on Vercel
1. Push the folder to a new GitHub repo:
   ```bash
   git init
   git add .
   git commit -m "2 cities photobooth"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/two-cities-photobooth.git
   git push -u origin main
   ```
2. On **vercel.com** → Add New → Project → import the repo.
3. In **Environment Variables** add `MONGODB_URI` (and `MONGODB_DB=photobooth`).
4. Click **Deploy**. You get `https://your-project.vercel.app` 🎉

## How the room code works
- Person 1 takes their 4 poses → the app saves them and creates a code like **`K7P4XM`**.
- Person 1 sends the code (or the link `/b/K7P4XM`) on WhatsApp/Instagram.
- Person 2 opens the site → types the code in **"Got a room code?"** → takes their 4 poses.
- The strip completes. Anyone with the code can open it and save it.
- A room can only be completed once, so nobody can overwrite your partner's half.

## YouTube song
- Paste any link: `youtube.com/watch?v=…`, `youtu.be/…`, Shorts, or YouTube Music.
- Add `?t=45` (or `&t=1m5s`) to the link to start from the hook.
- The song plays in a small YouTube player on the page (the official way to play YouTube songs on a site). Your partner hears the same song when they pose.
- **iPhone:** Safari sometimes doesn't let a site start sound by itself. If the song doesn't start, the page shows a hint, so just tap ▶ on the video once.

## Ideas to add next
- Colour / sepia / film filters
- 3 or 6 poses option
- Countdown sound pack, custom strip colours
- A gallery of your past strips (add login)
