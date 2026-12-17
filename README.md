# Overview

As a software engineer, I wanted to learn how to build an interactive web map from open data: querying OpenStreetMap, cleaning geographic data, displaying it with a JavaScript mapping library, and letting people save and organize their own places.

**My Places Map** is a web map where you build personal collections of points of interest. You can make a "Game Shops" collection, a "Hikes to Try" collection, or anything else, give each one its own pin color, and check or uncheck collections to choose which ones are shown on the map. Clicking any marker opens a popup with the place's name, type, address, hours and website.

How to use it:
- **Getting Started collection:** loaded on your first visit with 25 real game shops around Seattle. Some of its popups include tips on using the app.
- **Show or hide collections:** use the checkboxes in the side panel. Click a collection's name to zoom to it, the color square to change its pin color, ✎ to rename it, ⤓ to download it as a GeoJSON file, or 🗑 to delete it.
- **Public map data:** the map asks for your location and loads game shops, trailheads or parks around you from OpenStreetMap. Move the map and press **Search this area** to load more. Click any public place and press **★ Save** to add it to a collection.
- **Add your own place:** press **+ Add a place by clicking the map**, then click a spot. The address is looked up automatically.
- **Search:** use the search box in the top left to find any address or place.

Collections are saved automatically in your browser, so they are still there when you come back. You can also **Sign in with Google** to keep your collections in sync across devices. Anything you saved before signing in is uploaded to your account.

**Data sources:** place data comes from [OpenStreetMap](https://www.openstreetmap.org/copyright) (© OpenStreetMap contributors, ODbL). Live data is queried through the [Overpass API](https://overpass-api.de/), address search uses [Nominatim](https://nominatim.openstreetmap.org/), and the Getting Started collection is a cleaned export of King County game shops made with [Overpass Turbo](https://overpass-turbo.eu/).

**Purpose:** I wrote this software to practice working with GIS data end to end (finding the right OpenStreetMap tags, querying and cleaning the data, and presenting it on an interactive map) and to build something I would use myself for keeping track of places I want to visit.

[Software Demo Video](http://youtube.link.goes.here)

# Development Environment

- **Editor:** Visual Studio Code with the Live Server extension (or `python -m http.server`) for local testing
- **Hosting:** GitHub Pages
- **Data tools:** Overpass Turbo for querying OpenStreetMap, Python for cleaning the exported GeoJSON

The app is written in **HTML, CSS and JavaScript** with no build step. Libraries and services:
- [Leaflet.js](https://leafletjs.com/) 1.9.4: the interactive map, markers and popups
- [Leaflet Control Geocoder](https://github.com/perliedman/leaflet-control-geocoder): the address search box (Nominatim)
- OpenStreetMap map tiles, the Overpass API for live data, and the browser's `localStorage` for saving collections
- [Supabase](https://supabase.com/) (supabase-js 2): Google sign-in and a Postgres database for syncing collections, protected by row-level security

# Useful Websites

- [Leaflet documentation](https://leafletjs.com/reference.html)
- [Overpass Turbo](https://overpass-turbo.eu/)
- [Overpass API language guide (OSM Wiki)](https://wiki.openstreetmap.org/wiki/Overpass_API/Language_Guide)
- [OSM Wiki: Tag:shop=games](https://wiki.openstreetmap.org/wiki/Tag:shop=games)
- [Taginfo: values of the shop key](https://taginfo.openstreetmap.org/keys/shop#values)
- [MDN: Window.localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)

# Future Work

- Let users make a collection public and share it with a link
- Edit a saved place's details and move its pin after saving
- Sync changes live between two open devices instead of on page load
