# Nexivo Originals: design document

Ten games, each built around one mechanic. They share plumbing
(`assets/originals/core.js`: saving, sound switch, fixed-step loop, pause) and
nothing you can see or hear. Research and originality notes for every game are
in [originality.md](originality.md).

| # | Game | One-line idea | Status |
|---|---|---|---|
| 1 | Shadow Shift | You block the light, and your shadow walks in the dark you make | Playable, 12 rooms |
| 2 | Time Loop 9 | Nine seconds, nine selves, one room | Designed, next |
| 3 | Gravity Rebel | You cannot walk; you can only decide which way is down | Designed, next |
| 4 | Memory Thief | What you stop looking at stops existing | Designed |
| 5 | One Pixel World | Grow a living world from a single pixel | Designed |
| 6 | Sound Hunter | Noise is your only light, and everything else hears it too | Designed |
| 7 | Chaos Chef | A kitchen where every ingredient has its own physics | Designed |
| 8 | Dream Architect | If two paths look joined, they are | Designed |
| 9 | Virus Evolution | Steer an invented organism through a changing world | Designed |
| 10 | Reality Breaker | Find the rules of a room, then break one | Designed |

## Rules for every Original

- One idea, taught by playing, then combined with itself. No long tutorial text.
- Own title screen, lettering, palette, drawing method, sounds, pause, win and
  lose screens. The test: with the title hidden, two Originals must not be
  mistaken for each other.
- Win, lose and restart in every mode. Restart is instant.
- Keyboard and touch from the first version. Touch targets are at least 44 px.
- Pauses when the page loses focus. Survives resizing and rotation.
- Progress stays in the browser. No invented players, scores or leaderboards.
- Rules are separate from drawing, so a scripted player can finish every level
  in a test. A level nobody can prove solvable does not ship.
- Canvas 2D and Web Audio by default. Phaser or Three.js only when a game needs
  what they add. Dream Architect is the only likely case.
- Each game ships alone, after its own tests pass, before the next is started.

## 1. Shadow Shift (built)

- **Loop:** read the lights, make a dark path with your body or a crate, send
  the shade along it, shift, reach the door.
- **Rules:** lamp light burns the shade in 0.38 s. Stone, crates, closed doors
  and your body cast shadow; bars do not. Violet blocks are firm in the dark,
  amber blocks in the light. Shift swaps the two characters.
- **Win and lose:** reach the door; three flames per room, lost to spikes,
  falls and a boss's stare.
- **Progression:** three chapters of four rooms. Bosses: The Lidless (one eye
  that hunts body or shade), The Twins (two sweeping eyes), Noon (a sun that
  floods the room on a rhythm).
- **Replay:** three stars a room, best scores, five shades, ten achievements,
  one mirrored Daily Trial a day.
- **Look and sound:** paper shadow theatre, ink on lamplit paper, lettering that
  casts real shadows. Plucked notes and felt thuds, all synthesised.

## 2. Time Loop 9

- **Loop:** you have nine seconds in a room. When they end, time rewinds and
  your last run repeats beside you. Up to nine selves work together.
- **Rules:** past selves are solid: stand on them, be blocked by them, have them
  hold switches, throw you a key or take a hit for you. A past self that is
  stopped from doing what it did **frays**, and a frayed self vanishes at the
  end of the loop. Changing history is a cost to plan for.
- **Win and lose:** all exits lit in the same second. Lose when loop nine ends
  unsolved.
- **Progression:** 18 rooms in three wings: Echoes (switches), Handovers
  (passing objects), Frays (rooms where you must break a past self on purpose).
- **Replay:** fewest loops, a full nine-second playback of all selves after each
  room, daily room with a fixed seed.
- **Look and sound:** flat Swiss railway clock graphics, one colour per self,
  thick numerals. Every self plays one instrument line, so a solved room is a
  finished nine-second tune.
- **Controls:** arrows or stick, act, end loop early, undo last loop.
- **Technical:** record input per fixed step, never positions, so replays stay
  exact. Main risk: small drift, avoided by integer positions.

## 3. Gravity Rebel

- **Loop:** you never walk. Turn gravity to any angle and fall, roll, swing and
  brake through a machine that wants you to stay put.
- **Rules:** gravity turns through a full circle, not four steps, and it moves
  everything loose: crates, liquid, enemies, doors on hinges. Turning spends
  **defiance**, which refills only while you touch something. Abilities, one per
  chapter: Hold (freeze your own fall for a moment), Split (your gravity differs
  from the room's), Well (drop a point that pulls).
- **Win and lose:** reach the breach. Lose to crushers, saws or falling out.
- **Progression:** 20 chambers in four sectors and one chase.
- **Replay:** fewest degrees turned, time medals, daily chamber.
- **Look and sound:** risograph print in two inks, halftone dots that lean
  with gravity. Sub-bass that bends as gravity turns.
- **Controls:** left and right to turn, or drag a dial anywhere on a phone.
- **Technical:** small rigid-body solver for circles and boxes. Main risk:
  motion sickness. The camera never rotates; a level arrow shows down.

## 4. Memory Thief

- **Loop:** walk a house that forgets. Anything out of your lamp's cone for a few
  seconds is lost, and the room closes up without it.
- **Rules:** you can hold three things in mind; held things stay. To rebuild a
  room, place remembered objects where the clues say they stood: dust outlines,
  worn carpet, a tune, a photograph. A right placement brings back a door or a
  stair. The Thief takes whatever you look at least.
- **Win and lose:** restore the room's last memory. Lose when the Thief empties
  the room.
- **Progression:** nine rooms of one house at three ages, then a procedural mode
  that builds rooms from a seed. Three difficulty levels change how fast things
  fade.
- **Replay:** fewest looks, daily room, a memory album.
- **Look and sound:** gouache on grey card, colour only where memory holds. Music
  box that loses notes as objects vanish.
- **Technical:** top-down rooms on a grid. Main risk: feeling unfair. Fading
  things always flicker first, and each clue is checked by a solver.

## 5. One Pixel World

- **Loop:** start with one pixel. Split it, tint it, put it beside others, and
  watch combinations take hold.
- **Rules:** results come from where pixels sit, not from a recipe list. Each
  pixel has warmth, wetness and life, and neighbours change each other. Small
  shapes that keep themselves going become creatures with inherited shape and
  colour.
- **Win and lose:** goals per age, such as keep three species alive for a day. A
  world can die, and its fossils seed the next one.
- **Progression:** six ages, about 40 discoveries found by rule checks.
- **Replay:** world seeds, naming creatures, export as a picture.
- **Look and sound:** true pixel art on a 160 by 100 world, 24 colours. One tone
  per living species, so the ecosystem is the chord.
- **Technical:** cell simulation in a typed array, one third updated per frame on
  phones. Main risk: aimlessness, answered by the age goals.

## 6. Sound Hunter

- **Loop:** the world is black. Clap, step or throw a stone to see it for a
  moment, and move before what heard you arrives.
- **Rules:** each surface answers differently: stone rings far, cloth swallows,
  water ripples and gives you away for longer. Enemies hunt the place the sound
  came from, so echoes can be thrown to mislead them. Hidden passages ring hollow.
- **Win and lose:** collect the lost notes and leave. Lose when caught twice.
- **Progression:** ten handmade caves, then endless seeded ones.
- **Replay:** quietest run, daily cave.
- **Look and sound:** engraved white lines on black that spread like ripples.
  Positioned Web Audio. Every sound also has a shape, so the game can be
  played muted.
- **Technical:** wave front as traced rays with timed fade. Main risk: visual
  similarity to other sonar games, so line engraving replaces dots and rings.

## 7. Chaos Chef

- **Loop:** orders arrive, ingredients drop, and nothing stays where you put it.
  Fling, stack, squash and pour into the right pan before the bell.
- **Rules:** ingredients have character: onions roll away, dough sticks and
  grows, chillies set light to neighbours, eggs break above a certain speed.
  Recipes are states to reach (hot, flat, coated), so there are several ways to
  cook each dish. Kitchen events: tilting ship, power cut, cat.
- **Win and lose:** fill the bell's score target. Three walked-out customers end
  the shift.
- **Progression:** five kitchens, 24 recipes unlocked by cooking with new
  states.
- **Replay:** endless shift, daily menu, combo scores.
- **Look and sound:** cut fruit-sticker colours, thick wobbling outlines. Rhythm
  made from chopping and sizzling.
- **Controls:** drag and fling with mouse or finger; keys move a hand cursor.
- **Technical:** soft circles and boxes, at most 40 bodies.

## 8. Dream Architect

- **Loop:** turn a dream until its broken paths meet, build a portal, and lead
  the sleeper to the door.
- **Rules:** seen from a fixed angle, paths that touch on screen are joined. You
  rotate single rooms, not only the whole view, and portals keep the gravity of
  the side you enter by.
- **Win and lose:** the sleeper reaches the door. Lose when the alarm clock runs
  out of turns.
- **Progression:** 16 dreams, generated puzzles, and an editor.
- **Sharing:** a level is a short text code, made and read in the browser with no
  account or server. Codes are checked strictly, and a level must be solved by
  its maker before a code appears.
- **Look and sound:** blueprint linework that fills with watercolour when solved.
  Slow glass tones.
- **Technical:** isometric geometry in Canvas first; Three.js only if rotation
  needs true depth. Main risk: closeness to Monument Valley in look, so no
  pastel towers, no princess and no crows.

## 9. Virus Evolution

- **Loop:** guide an invented organism, a *glim*, across a dish whose climate
  keeps changing. Spend mutations before the next season arrives.
- **Fiction:** glims are imaginary. The game has no humans, illness, real
  organisms or real biology, and it says so on the title screen.
- **Rules:** each mutation adds a limb or organ that you can see and that changes
  movement. Traits interact: glass skin stores light but cracks in cold. Rivals
  evolve from the same tree against you.
- **Win and lose:** reach one of five end forms. Lose when no glims are left.
- **Progression:** 45 mutations in three branches; dishes grown from a seed.
- **Replay:** a museum of end forms, daily dish.
- **Look and sound:** glowing cut glass on deep green. Clicks and hums that grow
  into speech.
- **Technical:** up to 200 agents on a grid. Main risk: balance, checked by
  automatic players that favour one branch each.

## 10. Reality Breaker

- **Loop:** each room obeys a law you are not told. Test it, name it, then turn
  one law off.
- **Rules:** laws are things like *falling*, *touching*, *time runs forward*,
  *still things stay still*. Tap an object to see which laws it obeys. You carry
  one break at a time and must leave it behind to take another. Breaking a law
  affects everything under it, you included.
- **Win and lose:** reach the glitch. Lose if you break the law holding you
  together, and restart at once.
- **Progression:** 20 rooms over five laws, then rooms with two breaks.
- **Replay:** fewest breaks, alternative solutions recorded.
- **Look and sound:** technical manual pages whose diagrams move, with torn paper
  where a law is off. Each law is a layer of the music, and breaking it mutes
  that layer.
- **Technical:** one set of physics switches read every step. Main risk:
  unwinnable states, checked by a search over each room.

## Build order

1. Shadow Shift: built and tested.
2. Time Loop 9, then Gravity Rebel.
3. Memory Thief, Sound Hunter, Reality Breaker, Chaos Chef, Dream Architect, One
   Pixel World and Virus Evolution, one at a time.

## Adding an Original

1. Code in `assets/originals/<slug>/main.js` and `style.css`.
2. Page in `content/originals/<slug>.md`; copy `shadow-shift.md`. The page
   address is `/originals/<slug>/`, and the homepage, landing page, search and
   categories pick it up.
3. Pictures: `static/images/games/<slug>.webp` with `-tall` and `-feature`, and room
   pictures in `static/images/originals/`. Run `node tests/og.mjs`.
4. A scripted player and a test file in `tests/`, added to `npm test`.
5. A line in `docs/game-licenses.md` and a report in `originality.md`.
