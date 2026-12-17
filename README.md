# Overview

As a software engineer, I wanted to learn how to build a complete web mapping application from open data: finding and querying data in OpenStreetMap, cleaning it, displaying it with a JavaScript mapping library, and connecting the app to live services for real-time data and user accounts.

**My Places Map** is a web map for building personal collections of places. You might make a "Game Shops" collection and a "Hikes to Try" collection, give each its own pin color, and check or uncheck collections to choose which are shown on the map. Clicking any marker opens a popup with the place's name, type, address, hours and website.

**Live site:** https://that-on3-guy.github.io/poi-map/

How to use it:
* **Getting Started collection:** on your first visit, the map loads a collection of 25 real game shops around Seattle. Some of its popups include tips on using the app.
* **Show or hide collections:** use the checkboxes in the side panel. Click a collection's name to zoom to it, the color square to change its pin color, ✎ to rename it, ⤓ to download it as a GeoJSON file, or 🗑 to delete it.
* **Browse public places:** the map asks for your location and loads game shops, trailheads or parks around you. Pick categories in the panel, move the map and press **Search this area** to load more. Click any public place and press **★ Save** to add it to a collection.
* **Add your own place:** press **+ Add a place by clicking the map**, then click a spot. The address fills in automatically.
* **Search:** use the search box in the top left to find any address or place.
* **Sign in with Google (optional):** without an account, collections are saved in your browser. Sign in to keep them in sync on every device. Anything you saved before signing in is uploaded to your account.

**Data sources:** all place data comes from [OpenStreetMap](https://www.openstreetmap.org/copyright) (© OpenStreetMap contributors, ODbL). Public places are queried live from the Overpass API for whatever area is on screen, and address search uses Nominatim. The Getting Started collection is a King County export I made with Overpass Turbo and cleaned by hand, from 120 results down to 84 relevant shops. If the public Overpass servers are busy, the map tries backup servers and then shows that saved snapshot, so it always has data to display.

**Purpose:** I wrote this software to practice working with geographic data from end to end, from finding the right OpenStreetMap tags to presenting the results on an interactive map, and to learn how a static website can connect to live services: a public data API for up-to-date places, and a hosted database with Google sign-in for saving each user's collections securely. It's also something I'll use myself to keep track of places I want to visit.

[Software Demo Video](http://youtube.link.goes.here)

# Development Environment

**Tools**
* Visual Studio Code with the Live Server extension for local development and testing
* Git and GitHub for version control, and GitHub Pages for hosting
* Overpass Turbo for querying OpenStreetMap and exporting GeoJSON
* Supabase dashboard (database, row-level security, Google sign-in) and Google Cloud Console (OAuth client)

**Language and libraries**

The app is written in **JavaScript, HTML and CSS**, with no build step or framework. It uses:
* [Leaflet.js](https://leafletjs.com/) 1.9.4 for the interactive map, markers and popups, with OpenStreetMap map tiles
* [Leaflet Control Geocoder](https://github.com/perliedman/leaflet-control-geocoder) for the address search box
* The [Overpass API](https://overpass-api.de/) for live OpenStreetMap data, with automatic fallback servers
* [Supabase](https://supabase.com/) (supabase-js 2) for Google sign-in and a PostgreSQL database that syncs each user's collections, protected by row-level security so users can only read their own data
* The browser's `localStorage` for saving collections when signed out

The code is split into small files by responsibility: `markers.js` (pins and popups), `storage.js` (collections), `cloud.js` (sign-in and sync), `publicData.js` (live data and fallback) and `app.js` (the map and user interface).

**AI use**

My main use of AI (Claude) in this project was to help me understand how to link the pieces of my app up to live services: how a static site on GitHub Pages can query the Overpass API, and how to connect Google sign-in, Supabase and the database so each user's collections are saved securely.

I also used AI to help write and test various parts of my code as I wanted to make sure that I wasn't making any major errors since this application has a live service portion.

# Useful Websites

* [Leaflet Documentation](https://leafletjs.com/reference.html)
* [Overpass Turbo](https://overpass-turbo.eu/)
* [Overpass API Language Guide (OSM Wiki)](https://wiki.openstreetmap.org/wiki/Overpass_API/Language_Guide)
* [OSM Wiki: Tag:shop=games](https://wiki.openstreetmap.org/wiki/Tag:shop=games)
* [Taginfo: Values of the shop Key](https://taginfo.openstreetmap.org/keys/shop#values)
* [MDN: Window.localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)
* [Supabase: Login with Google](https://supabase.com/docs/guides/auth/social-login/auth-google)
* [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)

# Future Work

* Let users make a collection public and share it with a link
* Edit a saved place's details and move its pin after saving
* Sync changes live between two open devices instead of on page load
* Keep a fallback data snapshot for any region, not just King County
* Add a custom domain so the Google sign-in screen shows the site's own name
