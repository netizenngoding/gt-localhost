// Mural layouts for build/intro_murals.ts.  Every mural is a tiny world drawn
// by the server's world renderer (1600x960, tile = 1600/width) with avatars
// rendered by the game wasm standing on tiles.  `world(w, weather)` makes the
// world 6 rows taller than what is visible so the renderer's darkened bedrock
// rows fall below the picture.
function world(Scene, w, weather) {
  const rows = Math.ceil(960 / (1600 / w));
  const s = new Scene(w, rows + 6, weather);
  s.rows = rows;
  // Grass is a decoration that sits on top of the dirt, like in game.
  s.ground = (y, top = "Dirt", fill = top, deco = top === "Dirt" ? "Grass" : null) => {
    s.rect(0, y, w - 1, rows + 5, "fg", fill);
    s.rect(0, y, w - 1, y, "fg", top);
    s.rect(0, y, w - 1, rows + 5, "bg", "Cave Background");
    s.deco = deco;
    s.groundY = y;
  };
  s.finish = () => {
    if (!s.deco) return;
    for (let x = 0; x < w; x++) {
      const t = s.world.tiles[(s.groundY - 1) * w + x];
      if (!t.fg) s.fg(x, s.groundY - 1, s.deco);
    }
  };
  return s;
}
const W = { sunny: 4, night: 2, spring: 21, jungle: 32, valentine: 36, meteor: 47, stargazing: 48, autumn: 35, sunset: 0 };

exports.scenes = {
  // 1. Close-up: a gardener planting the first block of the world.
  garden(Scene) {
    const s = world(Scene, 12, W.spring);       // tile 133 px, 8 rows visible
    s.ground(6);
    s.fg(2, 5, "Pastel Pink Flower Block"); s.fg(3, 5, "Pastel Yellow Flower Block");
    s.fg(9, 5, "Pastel Purple Flower Block"); s.fg(10, 5, "Pastel Pink Flower Block"); s.fg(10, 4, "Pastel Aqua Flower Block");
    s.fg(1, 5, "Bush"); s.fg(11, 5, "Bush");
    s.player(5, 5, ["Straw Hat", "Overalls", "Boots", "Pickaxe"]);
    s.player(7, 5, ["Pink Hair Bow", "Lovely Pink Dress", "Pink Hair"], { flip: true });
    return s;
  },

  // 2. Builders raising a tower.
  builders(Scene) {
    const s = world(Scene, 18, W.sunny);       // tile 89 px
    s.ground(9);
    for (let y = 3; y <= 8; y++) { s.fg(6, y, "Bricks"); s.fg(11, y, "Bricks"); s.rect(7, y, 10, y, "bg", "Brick Background"); }
    s.rect(6, 3, 11, 3, "fg", "Steel Girder");
    s.fg(8, 5, "Glass Pane"); s.fg(9, 5, "Glass Pane");
    s.fg(8, 8, "Door"); s.fg(12, 8, "Sign");
    s.fg(7, 2, "Bricks"); s.fg(8, 1, "Bricks");
    s.rect(14, 6, 16, 6, "fg", "Wooden Platform");
    s.player(4, 8, ["GrowBeats Headphones", "Jeans", "Boots", "Golden Pickaxe", "Backpack"]);
    s.player(9, 2, ["Spikey Hair", "Tank Top", "Cargo Shorts", "Pickaxe"], { flip: true });
    s.player(15, 5, ["Party Hat", "Fancy Pants", "Sword"], { flip: true });
    s.player(14, 8, ["Brown Hair", "Overalls", "Moon Boots"], { flip: true });
    return s;
  },

  // 3. Jungle expedition.
  jungle(Scene) {
    const s = world(Scene, 20, W.jungle);       // tile 80 px
    s.ground(10);
    s.rect(0, 2, 3, 9, "bg", "Leaf Block"); s.rect(16, 3, 19, 9, "bg", "Leaf Block");
    s.rect(0, 1, 4, 1, "fg", "Leaf Block"); s.rect(15, 2, 19, 2, "fg", "Leaf Block");
    s.fg(2, 9, "Palm Tree"); s.fg(17, 9, "Palm Tree"); s.fg(6, 9, "Bush"); s.fg(13, 9, "Bush");
    s.rect(9, 6, 12, 6, "fg", "Leaf Block"); s.fg(10, 5, "Floating Leaf");
    s.fg(5, 9, "Waterfall"); s.fg(5, 8, "Waterfall"); s.fg(5, 7, "Waterfall");
    s.player(8, 9, ["Cowboy Hat", "Buckskin Pants", "Climbing Boots", "Backpack", "Wooden Sword"]);
    s.player(11, 5, ["Parrot Wings", "Camo Pants", "Slouch Beanie"], { flip: true });
    s.player(14, 9, ["Farmgirl Hair", "Fairy Dress", "Fairy Wings"], { flip: true });
    return s;
  },

  // 4. Castle arches at sunset.
  castle(Scene) {
    const s = world(Scene, 22, W.autumn);       // tile 73 px
    s.ground(11, "Castle Stone", "Castle Stone");
    for (const x of [3, 8, 13, 18]) for (let y = 4; y <= 10; y++) s.fg(x, y, "Castle Stone");
    s.rect(2, 3, 19, 3, "fg", "Castle Stone");
    s.rect(3, 4, 18, 10, "bg", "Castle Stone Background");
    for (const x of [2, 4, 7, 9, 12, 14, 17, 19]) s.fg(x, 2, "Castle Turret");
    s.fg(10, 10, "Castle Door"); s.fg(11, 10, "Castle Door");
    s.fg(5, 6, "Castle Chandelier"); s.fg(15, 6, "Castle Chandelier");
    s.player(6, 10, ["Knight Helmet", "Knight's Chainmail - Lion", "Sword"]);
    s.player(15, 10, ["Knight's Helm - Crusader", "Knight's Chainmail - Crown", "Sword And Shield"], { flip: true });
    s.player(10, 2, ["Wizard Hat", "Vampire Cape", "Legendary Orb"]);
    return s;
  },

  // 5. Pink festival.
  hearts(Scene) {
    const s = world(Scene, 20, W.valentine);    // tile 80 px
    s.ground(10, "Pastel Pink Block", "Heartcastle Stone");
    s.rect(4, 4, 15, 9, "bg", "Heartcastle Stone Background");
    s.fg(4, 9, "Heartcastle Column"); s.fg(15, 9, "Heartcastle Column");
    s.fg(4, 8, "Heartcastle Column"); s.fg(15, 8, "Heartcastle Column");
    s.rect(4, 4, 15, 4, "fg", "Heartcastle Stone");
    for (const x of [4, 7, 12, 15]) s.fg(x, 3, "Heartcastle Turret");
    s.fg(9, 9, "Heartcastle Gate"); s.fg(10, 9, "Heartcastle Gate");
    s.rect(6, 6, 13, 6, "fg", "Heart Awning");
    s.fg(1, 9, "Romantic Bushes"); s.fg(18, 9, "Romantic Bushes"); s.fg(2, 9, "Pastel Pink Flower Block");
    s.player(7, 9, ["Pink Hair", "Fashionable Dress - Pink", "High Heels - Pink", "Pink Teeny Angel Wings"]);
    s.player(12, 9, ["Pink Fedora", "Pink Suitcoat", "Heart Glasses", "Heartbow"], { flip: true });
    s.player(10, 5, ["Loving Halo", "Heart Shirt", "Rainbow Wings"]);
    return s;
  },

  // 6. Hero shot: the legend on top of a world lock.
  hero(Scene) {
    const s = world(Scene, 16, W.stargazing);   // tile 100 px, 10 rows
    s.ground(8, "Golden Block", "Golden Block");
    s.rect(6, 7, 9, 7, "fg", "Golden Block");
    s.fg(7, 6, "World Lock"); s.fg(8, 6, "Diamond Lock");
    s.fg(2, 7, "Streetlamp"); s.fg(13, 7, "Streetlamp");
    s.player(7, 5, ["Legendary Wings", "Phoenix Crown", "Dragon of Legend", "Legendary Katana"], { flip: false });
    s.player(3, 7, ["Party Hat", "Tank Top", "Jeans"]);
    s.player(12, 7, ["Wizard Hat", "Fairy Dress", "Golden Halo"], { flip: true });
    return s;
  },
};

// Item icons packed into murals/icons.rttex for the flying elements.
exports.icons = [
  "Cherry Blossom Tree", "Magic Egg", "Gems", "World Lock", "Diamond Lock", "Golden Block", "Heartstone",
  "Legendary Wings", "Pickaxe", "Pastel Pink Flower Block", "Leaf Block", "Bricks", "Golden Pickaxe", "Rainbow Block", "Dragon of Legend",
];
