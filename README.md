# Tennis Wit De Bois

A simple tennis league app for tracking matches and standings among friends.

## Local Development

```bash
# Terminal 1 - Backend
cd backend && npm install && npm run dev

# Terminal 2 - Frontend
cd frontend && npm install && npm run dev
```

Open http://localhost:3000 - Passcode: `tennisisityea`

---

## Free Hosting Deployment

### Step 1: Deploy Backend to Render.com (FREE)

1. Go to https://render.com and sign up
2. Click "New" → "Web Service"
3. Connect your GitHub repo (push this code first) or use "Deploy from Git"
4. Configure:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment Variables:**
     - `PASSCODE` = `tennisisityea`
5. Click "Create Web Service"
6. Copy your URL (e.g., `https://tennis-league-backend-xxxx.onrender.com`)

### Step 2: Deploy Frontend to Cloudflare Pages (FREE)

1. Build the frontend locally:
   ```bash
   cd frontend
   echo "VITE_API_URL=https://YOUR-RENDER-URL-HERE/api" > .env.production
   npm run build
   ```

2. Go to https://dash.cloudflare.com → Pages → "Create a project"
3. Choose "Direct Upload"
4. Upload the `frontend/dist` folder
5. Set project name: `tennis-wit-de-bois`
6. Deploy!

Your site will be live at: **https://tennis-wit-de-bois.pages.dev**

---

## Total Cost: $0/month

| Component | Service | Cost |
|-----------|---------|------|
| Frontend | Cloudflare Pages | Free |
| Backend | Render.com | Free |
| Domain | tennis-wit-de-bois.pages.dev | Free |

---

## Players
- Michael
- Sved Brown
- Dan Lynchinator
- Conlay
- Al Moore
- Bobbalicious (white chocolate)
- Goosewing
- Lubbey
- Marcus Snipes

To add/remove players, edit `backend/data/players.json`.
