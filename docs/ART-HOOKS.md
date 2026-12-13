# Art and sound hooks

Gameplay never builds art or plays sound directly. Swap these modules; nothing else changes.

- `src/art/avatars.js`: `createAvatar(id, {color})` returns `{ object, update(state, dt) }`. `object` has its origin at the feet. `state` is `{ speed, y, ducking, crashed, crashT, stumble, cheer }`. The world sets lane and jump height on `object.position`; `update` only animates the body. `AVATAR_IDS` lists the six ids.
- `src/art/props.js`: `createProp(type)` returns an Object3D with its origin on the ground, centered in its lane. Types: `present`, `golden`, `reindeer`, `log`, `garland`, `tree`. Set `userData.spin = true` on pickups so they rotate. Pickups are centered on their origin, so the world lifts them to 0.7 m (2.1 m for air presents).
- `src/art/themes.js`: sky, fog, ground texture colors.
- `src/audio/sfx.js`: `sfx.register(name, fn)`. Names played today: `pickup`, `golden`, `jump`, `bump`, `countdown`, `go`, `results`. Reserved: `whoosh`, `levelup`.
