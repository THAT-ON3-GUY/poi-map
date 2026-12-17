# Setup Guide: My Places Map

This guide covers everything from an empty computer to a live website, and then the later Google sign-in step.

## Project files

```
poi-map/
├── index.html                  ← the page
├── css/style.css               ← how it looks
├── js/
│   ├── markers.js              ← pin icons and popup text
│   ├── cloud.js                ← optional Google sign-in + cloud sync (Supabase)
│   ├── storage.js              ← personal collections (browser, or cloud when signed in)
│   ├── publicData.js           ← live OpenStreetMap data + backup snapshot
│   └── app.js                  ← builds the map and connects everything
├── data/
│   ├── getting_started.geojson ← 25-shop tutorial collection
│   └── shops_cleaned.geojson   ← 84-shop backup snapshot (King County)
├── README.md                   ← course README (fill in the video link)
└── SETUP.md                    ← this file
```

Keep this folder structure exactly as it is. The page loads the other files by these paths.

---

## Part 1: Install the tools (one time)

1. **Visual Studio Code:** https://code.visualstudio.com
2. In VS Code, open the Extensions panel (the squares icon on the left), search for **Live Server** by Ritwick Dey, and install it.
3. **A GitHub account:** https://github.com/signup
4. Optional: **GitHub Desktop** (https://desktop.github.com), if you'd rather not use Git commands.

## Part 2: Run it on your computer

1. Unzip `poi-map.zip` somewhere easy to find, like `Documents/poi-map`.
2. In VS Code, go to **File → Open Folder…** and choose the `poi-map` folder.
3. Right-click `index.html` and choose **Open with Live Server**. Your browser opens at something like `http://127.0.0.1:5500`.
   - No VS Code? Open a terminal in the folder and run `python -m http.server 8000`, then go to `http://localhost:8000`.
   - **Don't double-click `index.html`.** Opened that way (a `file://` address), the browser blocks the page from loading its data files, so the tutorial collection won't appear.
4. When the browser asks to use your location, choose Allow to load public places near you, or Block to stay in Seattle.

## Part 3: Check that the requirements work

Go through this list before recording your video:

- [ ] **At least 20 markers:** the Getting Started collection shows 25 pins around Seattle.
- [ ] **Popups:** clicking a pin shows its name, type, address, hours and website.
- [ ] **Filter (stretch challenge):** unchecking a collection hides its pins, and the Game shops / Trailheads / Parks checkboxes change the public dots.
- [ ] **Live data from a server (stretch challenge):** the status line says "Showing N public places in this area." Pan somewhere else and press **Search this area**.
- [ ] **Different marker graphics (stretch challenge):** pins for saved places, colored per collection, and round dots for public data, colored by category.
- [ ] Add a place by clicking the map, reload the page, and confirm it's still there.
- [ ] Make a "Hikes to Try" collection, turn on **Trailheads**, and save one to it.

To start over as a brand-new visitor, open your browser's developer tools (F12), go to **Application → Local Storage**, delete the `poiMap.v1` entry, and reload.

## Part 4: Put it online with GitHub Pages

1. On GitHub, click **New repository**. Name it something like `poi-map` and make it **Public**. Don't add a README, since you already have one.
2. Upload the files. Pick one way:
   - **In the browser:** on the new repo's page, click **uploading an existing file**, drag in *everything inside* the `poi-map` folder (index.html, README.md, SETUP.md and the `css`, `js` and `data` folders), then click **Commit changes**.
   - **With GitHub Desktop:** go to File → Add local repository → choose the folder → Publish repository.
   - **With Git:**
     ```
     cd poi-map
     git init
     git add .
     git commit -m "My Places Map"
     git branch -M main
     git remote add origin https://github.com/YOUR-USERNAME/poi-map.git
     git push -u origin main
     ```
   Either way, `index.html` must end up at the **top level** of the repository, not inside another folder.
3. In the repo, go to **Settings → Pages**. Under "Build and deployment," set **Source** to *Deploy from a branch*, then **Branch** to `main` and `/ (root)`, and click **Save**.
4. After a minute or two, the page shows your site's address: `https://YOUR-USERNAME.github.io/poi-map/`. Open it and run the Part 3 checklist again.

To update the site later, upload or push the changed files. Pages republishes automatically within a minute or two.

## Part 5: Finish the README and video

1. Record a **4–5 minute** video. Show the map running (the Part 3 checklist makes a good script), then walk through the code. A suggested order:
   `index.html` → `markers.js` → `storage.js` → `cloud.js` → `publicData.js` → `app.js`.
2. Upload it to YouTube (Unlisted is fine).
3. In `README.md`, replace `http://youtube.link.goes.here` with your video link, and edit any wording so it sounds like you.
4. Commit the updated README.

---

## Part 6: Google sign-in (optional)

The sign-in code is already in the project (`js/cloud.js`), with your Supabase project URL and publishable key filled in. Until the steps below are done, the **Sign in with Google** button will show an error, but everything else on the map works normally.

How it behaves once it's set up:
- **Signed out:** collections are saved in the browser, as before.
- **Signing in:** everything saved while signed out is uploaded to the account automatically. Empty collections are skipped, and the Getting Started tutorial is only uploaded the first time, so it never appears twice.
- **Signed in:** every change syncs to the cloud, so the same collections appear on any device.
- **Signing out:** the account's collections are removed from that browser, which matters on shared computers.

**Never put the Google Client Secret or your database password in the site's code or send them to anyone.** The project URL and publishable key are designed to be public.

### 6a. Supabase database
1. In your Supabase project, open **SQL Editor**, paste this, and click **Run**. It's safe to run again if you already ran an earlier version.
   ```sql
   create table if not exists collections (
     id uuid primary key default gen_random_uuid(),
     user_id uuid not null default auth.uid() references auth.users on delete cascade,
     name text not null,
     color text not null default '#e4572e',
     visible boolean not null default true,
     tutorial boolean not null default false,
     features jsonb not null default '[]',
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now()
   );
   alter table collections add column if not exists tutorial boolean not null default false;
   alter table collections add column if not exists created_at timestamptz not null default now();

   alter table collections enable row level security;
   grant select, insert, update, delete on collections to authenticated;

   drop policy if exists "own collections only" on collections;
   create policy "own collections only" on collections
     for all to authenticated
     using (auth.uid() = user_id) with check (auth.uid() = user_id);
   ```
   The policy at the end is the privacy rule: the database only ever returns a person's own collections, even though the publishable key is public.
2. To check it worked, open **Table Editor**. You should see a `collections` table marked as RLS enabled.

### 6b. Google sign-in client
1. Go to https://console.cloud.google.com and create a project.
2. Open **Google Auth Platform**, then fill in **Branding** (app name and support email) and **Audience** (External).
3. Under **Clients**, click **Create client** → type **Web application**:
   - **Authorized JavaScript origins:** `https://YOUR-USERNAME.github.io` and `http://localhost:5500`
   - **Authorized redirect URIs:** the callback URL shown on Supabase's **Authentication → Providers → Google** page
4. Copy the **Client ID** and **Client Secret**.
5. Under **Audience**, add your own Gmail as a **test user**. Before your grader or anyone else needs to sign in, click **Publish app**. While it's in Testing mode, only listed test users can sign in.

### 6c. Connect them
1. In Supabase, go to **Authentication → Providers → Google**, turn it on, paste the Client ID and Client Secret, and save.
2. In **Authentication → URL Configuration**, set **Site URL** to `https://YOUR-USERNAME.github.io/poi-map/` and add `http://localhost:5500` to the redirect allow list.

### 6d. Test it
1. Run the site locally with Live Server, add a place while signed out, then click **Sign in with Google**.
2. After Google sends you back, the panel should say "Signed in as …", and the place you added should still be there.
3. In Supabase's **Table Editor → collections**, you should see your collections as rows.
4. Open the site in a different browser or on your phone, sign in, and the same collections appear.

If sign-in fails with "provider is not enabled," step 6c isn't finished. "redirect_uri_mismatch" means the redirect URI in 6b doesn't exactly match the one Supabase shows. If you're sent back to the wrong page, check the URL Configuration in 6c.

Note: free Supabase projects pause after about a week with no activity. If sign-in stops working, open the Supabase dashboard and click **Restore**. The map still works without sign-in while the project is paused, and it falls back to the browser's collections.

---

## Appendix: Refresh the tutorial data

To rebuild the data files from newer OpenStreetMap data, run this at https://overpass-turbo.eu. Click **Run**, then **Export → GeoJSON → download**:

```
[out:json][timeout:60];
{{geocodeArea:King County, Washington}}->.a;
(
  nwr["shop"~"^(games|video_games|collector|hobby|toys|anime|comics?)$"](area.a);
  nwr["cafe"~"^board_games?$"](area.a);
  nwr["club"~"^(game|board_games|card_games)$"](area.a);
  nwr["shop"]["name"~"game|comic|hobb|tcg|dice|tabletop",i](area.a);
);
out center;
```

The export includes unrelated shops (coin dealers, kids' toy stores and so on) that need to be removed before using it.

## Troubleshooting

| Problem | Fix |
|---|---|
| No Getting Started pins | You opened the file directly. Use Live Server or `python -m http.server`. |
| "Live data is unavailable" | The public OpenStreetMap server is busy. The backup snapshot is shown instead, so try again in a minute. |
| Location never asked | Browsers only allow location on `https://` or `localhost` addresses. GitHub Pages is HTTPS, so it works there. |
| Changes don't appear online | Wait 1–2 minutes, then hard-refresh (Ctrl+Shift+R / Cmd+Shift+R). |
| Map is blank on GitHub Pages | Check that `index.html` is at the top level of the repo, and that the Pages branch is `main` / `(root)`. |
