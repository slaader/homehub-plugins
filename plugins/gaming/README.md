# Gaming plans

Open **Gaming → Plans**. Each game groups one or more guides. A guide can provide a loadout, a progression map, equipment advice and a downloadable file. The library is read-only. Only the renderer and format ship with this plugin.

## First plan

Create a private directory at `$HOME_HUB_HOME/data/plugins/gaming` (or `$DATA_DIR/plugins/gaming` with a custom data root). Place this example in `plans.json`.

```json
{
  "schemaVersion": 1,
  "plans": [{
    "game": "example",
    "gameTitle": "Example game",
    "id": "explorer",
    "title": "Explorer",
    "tags": ["Solo", "Travel"],
    "entries": {
      "map": {"title": "Map", "role": "Navigation", "body": "Start at the harbour."},
      "compass": {"title": "Compass", "body": "Follow the eastern path."}
    },
    "sections": [{
      "id": "start",
      "label": "Start",
      "summary": "Travel kit",
      "icon": "map",
      "views": [{
        "main": [{"kind": "features", "title": "Tools", "ids": ["map", "compass"]}],
        "aside": [{"kind": "note", "title": "First stop", "text": ["Visit the market before leaving."]}]
      }]
    }]
  }]
}
```

Check the directory before publishing.

```sh
node plugins/gaming/check.mjs "$HOME_HUB_HOME/data/plugins/gaming"
```

Open `#gaming/example/explorer` or link to a specific tab with `#gaming/example/explorer/start`. No restart is required when the catalog changes. To update a plan, copy its files first and atomically replace the catalog last. A missing catalog yields an empty library.

## Content format

- Each plan needs a unique `game` and `id` combination, a `gameTitle`, a `title` and at least one section. Route identifiers use lowercase letters, digits and hyphens. Optional presentation fields include `eyebrow`, `category`, `caption`, `tags`, `language`, `credit`, `version` and `featured` (entry IDs).
- The `entries` object maps IDs to a `title` and optional `role`, `body`, `tip`, `image`, `supports` (entry IDs) and `links`. Use `item: true` for equipment art. A link is an object with a `label` and an HTTPS `href`. Plans and content blocks can also have links.
- A section has an `id`, a `label` and one or more `views`. Each view contains a `main` array of blocks and an optional `aside` array. Multiple views need labels and appear as a stage switch. Stage, rotation and current point are remembered locally for the signed-in user and plan.
- Every block has a `title` and a `kind`. A `note` contains a `text` array of paragraphs. Use `features`, `skills`, `items`, `ranks` or `pair` with an ordered `ids` array for interactive entries. Skills may have an `optional` list of extra IDs. Items use `short` and `requirements` text. Ranks can start at a numeric `offset`.
- A `rotation` uses `options` with a `label` and `steps` as pairs of entry ID and instruction. A `damage` calculator uses a `description`, `unit` and optional `hint`. It multiplies the average of the two hit values by attacks per second.
- A `route` has a `points` array starting with a title at index zero. Each following point has a `title`, a `from` index pointing to an earlier point, and optional `stats` (strings), `note`, `links`, `major` and `image`. A panel in `panels` has a `label`, numeric `ids` and a matching `wide` array of [x, y] coordinates. Supply a second layout as `narrow` for phones. Panels may overlap at a branch. Together they must cover the entire route.

## Files and privacy

Upload nothing to the plugin source. Store each file beside the catalog under its lowercase SHA-256 digest, without an extension. Set `cover` or `image` to a WebP digest. For a download, add `"download": {"name": "example.txt", "digest": "..."}` to the plan, using the full digest and a safe ASCII filename. Catalogs are limited to 2 MiB and files to 16 MiB each.

All signed-in users and API clients with Hub read access can read every plan in this instance. This is a shared library. Keep secrets out of it. The authenticated routes are `GET /api/gaming/plans` and `GET /api/gaming/files/<digest>`. The server verifies each file against the current catalog and its checksum. It never fetches external content.
