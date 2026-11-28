# Working on SUBLEVEL

Read [DEVELOPMENT.md](DEVELOPMENT.md) before editing. Use its product direction for decisions and its latest resume point for verified release state and outstanding work. Scope changes to SUBLEVEL and review the latest main branch before publishing.

## Product focus

- Help listeners find underground music, understand the recording and its context, and hear it in the same session. Preserve the expandable track dossiers, original genre lists, archived editions, chart desk, magazine, saved library and persistent player. Deepen existing routes and content when adding features.
- Keep Discover 10 editorial and Top 10 source-ranked. Draw each daily edition from verified external recordings, use exact release artwork, and check that current selections are unique across rooms and distinct from published rankings. Preserve the previous dated edition when advancing the feed.
- Maintain the approved true-black (#000000) page canvas, neutral charcoal surfaces and teal accents, angled mastheads, sleeve artwork, bright wordmark and mobile-first navigation. Use shared typography and controls for new surfaces. Preserve Unsigned and its existing service and member data.
- Keep stable recording IDs and associated evidence, artwork, metadata, saved state and playlist references. Use verified YouTube, Spotify and Apple Music identities in that order, followed by other verified in-site providers. Leave unverified facts blank.

## Before calling a change complete

- Compare the affected flows with the prior release. For a daily data update, run `python sublevel/discover10.py PREVIOUS_DISCOVERY_JSON CANDIDATE_DISCOVERY_JSON --charts CANDIDATE_CHARTS_JSON`. Keep daily publication limited to editorial data.
- Verify affected navigation, expanded track information, archival access and player controls at mobile and desktop widths. Use the existing browser checks for all core routes and genre tabs when a change touches shared UI. Distinguish embedded-player checks from real audio and physical-device checks.
- After a functional deploy, confirm the live revision and document what passed, any remaining gaps and the next action in DEVELOPMENT.md. Documentation-only changes do not need a deployment.
