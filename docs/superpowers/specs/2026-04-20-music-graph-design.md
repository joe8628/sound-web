# Music Genre Graph — Design Spec
Date: 2026-04-20

## Overview

A self-hosted, browser-based force-directed graph visualization of music genres, subgenres, and artists. No backend, no build tools, no external dependencies. Runs from a static file server.

---

## Visual Style

Dark/warm aesthetic:
- Background: `#1c1917` (stone-950)
- Genre nodes: large, amber `#d97706`
- Subgenre nodes: medium, brown `#b45309`
- Artist nodes: small, dark `#292524` with gold `#d97706` border
- Edge lines: warm amber-brown `#a16207`, low opacity
- Labels: serif font, warm cream `#fef3c7`

---

## File Structure

```
sound-web/
├── index.html        # App shell: SVG container + side panel markup
├── app.js            # D3 force simulation, rendering, interactions
├── styles.css        # Dark/warm theme, side panel, node styles
├── data.json         # All nodes and edges
└── vendor/
    └── d3.min.js     # D3 v7, vendored locally
```

Run with: `python3 -m http.server 8080`

---

## Data Model

`data.json` contains two top-level arrays: `nodes` and `edges`.

### Node schema

```json
{
  "id": "string (unique, kebab-case)",
  "label": "string (display name)",
  "type": "genre | subgenre | artist",
  "description": "string",
  "links": [
    { "label": "string", "url": "string" }
  ]
}
```

- `parent` field on subgenre nodes is optional metadata (the edge defines the actual graph relationship)
- `links` array may be empty

### Edge schema

```json
{ "source": "node-id", "target": "node-id" }
```

Edges are undirected in the simulation but semantically directional (genre → subgenre → artist).

### Adding new data

To add an artist: append one node (`type: "artist"`) and one edge pointing to its genre or subgenre. No other changes required.

---

## Component Architecture

### `index.html`
- Loads `styles.css`, `vendor/d3.min.js`, `app.js`
- Contains `<svg id="graph">` — the graph canvas
- Contains `<aside id="panel">` — the side panel (hidden by default)
- Side panel inner structure: name heading, type badge, description paragraph, links list, close button

### `app.js`

Three responsibilities:

1. **Data loading** — `fetch('data.json')`, parse nodes and edges, map into D3-compatible format
2. **Force simulation** — D3 `forceSimulation` with:
   - `forceManyBody` (repulsion, keeps nodes spread)
   - `forceLink` (edge length constraints, shorter for subgenre→artist, longer for genre→subgenre)
   - `forceCenter` (pulls the whole graph to canvas center)
3. **Interactions**:
   - Drag: D3 drag behavior on all nodes
   - Click node: populate side panel with node data, open panel
   - Click SVG background: close panel
   - Hover: highlight node + its direct neighbors, dim all others (CSS class toggle)

No state management library. Two module-level variables track current state: `selectedNode` and `simulation`.

### `styles.css`

- Base reset and dark background
- SVG node styles by type (`.node-genre`, `.node-subgenre`, `.node-artist`)
- Hover and selected states (`.dimmed`, `.highlighted`)
- Side panel: fixed right, full height, CSS `transform: translateX(100%)` → `translateX(0)` transition on `.open`

---

## Interactions Detail

| Action | Result |
|---|---|
| Click genre/subgenre/artist node | Side panel opens with name, type badge, description, links |
| Click graph background | Side panel closes |
| Hover node | Node + direct connections highlighted; rest dimmed |
| Drag node | Node repositioned; simulation resumes briefly |

---

## Initial Dataset

Pre-seeded with a representative set of genres and artists covering:
- Rock (+ subgenres: Heavy Metal, Punk, Indie, Grunge)
- Electronic (+ subgenres: Techno, House, Ambient)
- Hip-Hop (+ subgenres: East Coast, West Coast, Trap)
- Jazz (+ subgenres: Bebop, Fusion)
- ~20–30 artists distributed across subgenres

Dataset stored entirely in `data.json`. Expandable by appending nodes and edges.

---

## Constraints

- No external CDN calls — D3 vendored locally
- No backend, no database, no authentication
- No admin UI — data edited directly in `data.json`
- No framework (React, Vue, etc.)
- Must work from `python3 -m http.server`
