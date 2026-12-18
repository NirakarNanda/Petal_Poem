# 🌸 Petal Poem

*A coded garden that never wilts — every flower hides a poem.*

A realistic 3D flower garden at sunset, built with **Next.js** and
**Three.js**. Wander among hundreds of blooms under a branching tree,
with hazy mountains behind, bees working flower to flower, and a low
glowing sun. **Tap any flower** and it opens the poem it was hiding.
Slide time forward (or press *Let night fall*) and the garden turns
moonlit — flowers glow, shooting stars cross, and the fireflies gather
to write *for you*. Somewhere in the field, one golden flower hides a
special poem. Can you find it? ✦

## Run it (Windows PowerShell)

```powershell
npm install
npm run dev
```

Then open http://localhost:3000 and tap a flower. 🌷

For a production build:

```powershell
npm run build
npm start
```

## Make it yours

- **Poems** live in [`lib/poems.ts`](lib/poems.ts) — 48 poems grouped by
  flower (Rose, Marigold, Lavender, Bluebell…), plus the golden flower's
  poem. Add your own lines; the garden will hide them in the blooms.
- **The garden engine** is [`lib/garden-engine.ts`](lib/garden-engine.ts) —
  flowers, tree, mountains, sun, moon, bees, fireflies, sound.
- **The frame** (header, counter, controls, poem card) is
  [`components/PoemGarden.tsx`](components/PoemGarden.tsx), styled by
  [`app/globals.css`](app/globals.css).
- Photographic bark/ground/leaf textures and the scanned wildflowers are
  CC0 assets from [Poly Haven](https://polyhaven.com), kept as data URIs
  in [`lib/assets.ts`](lib/assets.ts).

## Little things to try

- 🎧 Toggle the ♪ button for gentle wind-and-chimes garden sounds.
- 🌙 Drag the time slider slowly and watch the bees go home.
- 🏆 Find all the poems — and the one golden flower.
