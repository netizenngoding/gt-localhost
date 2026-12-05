/**
 * Legendary Wizard quest chains, generated 1:1 from ReuGT `World.h`
 * (`send_QuestView_*` -> `case N: quest_info / modify_inventory / quest_progress`).
 * Each chain has 20 steps; do not edit by hand.
 */

export interface LegendaryStep {
  step: number;
  text: string;
  extra: string;
  itemId: number | null;
  count: number | null;
  target: number | null;
  deliverEmpty: string | null;
  deliverReady: string | null;
}

export interface LegendaryQuest {
  id: string;
  title: string;
  icon: number;
  dialog: string;
  steps: LegendaryStep[];
}

export const LEGENDARY_QUESTS: readonly LegendaryQuest[] = [
 {
  "id": "honor",
  "title": "Quest For Honor",
  "icon": 1790,
  "dialog": "legendary_wizard",
  "steps": [
   {
    "step": 1,
    "text": "I challenge you to bring me 2,000 of those Sand thingies!",
    "extra": "",
    "itemId": 442,
    "count": 2000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Sand"
   },
   {
    "step": 2,
    "text": "I challenge you to bring me 100 of those Portraits thingies!",
    "extra": "",
    "itemId": 3818,
    "count": 100,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Portrait"
   },
   {
    "step": 3,
    "text": "You must crush 5,000 blocks! Destroy!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 5000,
    "deliverEmpty": "You are not yet worthy!",
    "deliverReady": "I have slain them all!"
   },
   {
    "step": 4,
    "text": "I challenge you to bring me 600 of those Display Box thingies!",
    "extra": "",
    "itemId": 1422,
    "count": 600,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Display Box"
   },
   {
    "step": 5,
    "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
    "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 50000,
    "deliverEmpty": "I will go plant more!",
    "deliverReady": "I have planted them all!"
   },
   {
    "step": 6,
    "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 28,
    "deliverEmpty": "I will quest onward!",
    "deliverReady": "I am talented!"
   },
   {
    "step": 7,
    "text": "I challenge you to bring me 3 of those Golden Diaper thingies!",
    "extra": "",
    "itemId": 1462,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Golden Diaper"
   },
   {
    "step": 8,
    "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 10000,
    "deliverEmpty": "I'm on my way!",
    "deliverReady": "I have learned!"
   },
   {
    "step": 9,
    "text": "I challenge you to bring me 1,000 of those Tombstone thingies!",
    "extra": "",
    "itemId": 784,
    "count": 1000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Tombstone"
   },
   {
    "step": 10,
    "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
    "extra": "",
    "itemId": null,
    "count": 100000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + fixint(adaBrp) + \" Gems"
   },
   {
    "step": 11,
    "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go smash more!",
    "deliverReady": "No blocks can beat me!"
   },
   {
    "step": 12,
    "text": "Do some good for the world. Save 100 ailing Growtopians by performing surgery!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 100,
    "deliverEmpty": "You haven't helped enough!",
    "deliverReady": "Saving lives is what I do"
   },
   {
    "step": 13,
    "text": "I need you to pick up some groceries for me. Collect 1,000 items from Providers.",
    "extra": "\\nadd_label|small|`o(Providers are items like Science Stations and Cows, that give you an item on a regular basis)|left|",
    "itemId": null,
    "count": null,
    "target": 1000,
    "deliverEmpty": "I'm on my way!",
    "deliverReady": "I'm a cow-puncher!"
   },
   {
    "step": 14,
    "text": "I challenge you to bring me 3 of those Golden Heart Crystal thingies!",
    "extra": "",
    "itemId": 1458,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Golden Heart Crystal"
   },
   {
    "step": 15,
    "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go pick fruit!",
    "deliverReady": "The fruit is no more!"
   },
   {
    "step": 16,
    "text": "I challenge you to bring me 1 of those Growie Award thingies!",
    "extra": "",
    "itemId": 1614,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Growie Award"
   },
   {
    "step": 17,
    "text": "I challenge you to bring me 3 of those Super Firework thingies!",
    "extra": "",
    "itemId": 1680,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Super Firework"
   },
   {
    "step": 18,
    "text": "I challenge you to bring me a pairs of Rainbow Wings thingies!",
    "extra": "",
    "itemId": 1672,
    "count": 10,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Rainbow Wings"
   },
   {
    "step": 19,
    "text": "I challenge you to bring me 3 of those Birth Certificate thingies!",
    "extra": "",
    "itemId": 1280,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Birth Certificate"
   },
   {
    "step": 20,
    "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
    "extra": "",
    "itemId": 1794,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Legendary Orb"
   }
  ]
 },
 {
  "id": "fire",
  "title": "Quest For Fire",
  "icon": 1790,
  "dialog": "legendary_wizard",
  "steps": [
   {
    "step": 1,
    "text": "I challenge you to bring me 2,000 of those Lava thingies!",
    "extra": "",
    "itemId": 4,
    "count": 2000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Lava"
   },
   {
    "step": 2,
    "text": "I challenge you to bring me 10 of those Paintbrushes!",
    "extra": "",
    "itemId": 3494,
    "count": 10,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Paintbrush"
   },
   {
    "step": 3,
    "text": "You must crush 5,000 blocks! Destroy!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 5000,
    "deliverEmpty": "You are not yet worthy!",
    "deliverReady": "I have slain them all!"
   },
   {
    "step": 4,
    "text": "I challenge you to bring me 600 of those Dragon Gate thingies!",
    "extra": "",
    "itemId": 598,
    "count": 600,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Dragon Gate"
   },
   {
    "step": 5,
    "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
    "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 50000,
    "deliverEmpty": "I will go plant more!",
    "deliverReady": "I have planted them all!"
   },
   {
    "step": 6,
    "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 28,
    "deliverEmpty": "I will quest onward!",
    "deliverReady": "I am talented!"
   },
   {
    "step": 7,
    "text": "I challenge you to bring me 10 of those Dragon Hand thingies!",
    "extra": "",
    "itemId": 900,
    "count": 10,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Dragon Hand"
   },
   {
    "step": 8,
    "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 10000,
    "deliverEmpty": "I'm on my way!",
    "deliverReady": "I have learned!"
   },
   {
    "step": 9,
    "text": "I challenge you to bring me 1,000 of those Dragon Tail thingies!",
    "extra": "",
    "itemId": 1114,
    "count": 1000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Dragon Tail"
   },
   {
    "step": 10,
    "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
    "extra": "",
    "itemId": null,
    "count": 100000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + fixint(adaBrp) + \" Gems"
   },
   {
    "step": 11,
    "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go smash more!",
    "deliverReady": "No blocks can beat me!"
   },
   {
    "step": 12,
    "text": "Do some good for the world. Save 100 ailing Growtopians by performing surgery!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 100,
    "deliverEmpty": "You haven't helped enough!",
    "deliverReady": "Saving lives is what I do"
   },
   {
    "step": 13,
    "text": "I need you to pick up some groceries for me. Collect 1,000 items from Providers.",
    "extra": "\\nadd_label|small|`o(Providers are items like Science Stations and Cows, that give you an item on a regular basis)|left|",
    "itemId": null,
    "count": null,
    "target": 1000,
    "deliverEmpty": "I'm on my way!",
    "deliverReady": "I'm a cow-puncher!"
   },
   {
    "step": 14,
    "text": "I challenge you to bring me 5 of those Ice Dragon Hand thingies!",
    "extra": "",
    "itemId": 1378,
    "count": 5,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Ice Dragon Hand"
   },
   {
    "step": 15,
    "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go pick fruit!",
    "deliverReady": "The fruit is no more!"
   },
   {
    "step": 16,
    "text": "I challenge you to bring me 1 of those Ultra Trophy 3000 thingies!",
    "extra": "",
    "itemId": 394,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Ultra Trophy 3000"
   },
   {
    "step": 17,
    "text": "I challenge you to bring me 5 of those Black Crystal Dragon!",
    "extra": "",
    "itemId": 2212,
    "count": 5,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Black Crystal Dragon"
   },
   {
    "step": 18,
    "text": "I challenge you to bring me 2 of those Devil Wings thingies!",
    "extra": "",
    "itemId": 1206,
    "count": 2,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Devil Wings"
   },
   {
    "step": 19,
    "text": "I challenge you to bring me a pairs of Teeny Devil Wings thingies!",
    "extra": "",
    "itemId": 3120,
    "count": 10,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Teeny Devil Wings"
   },
   {
    "step": 20,
    "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
    "extra": "",
    "itemId": 1794,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Legendary Orb"
   }
  ]
 },
 {
  "id": "steel",
  "title": "Quest For Steel",
  "icon": 1790,
  "dialog": "legendary_wizard",
  "steps": [
   {
    "step": 1,
    "text": "I challenge you to bring me 2,000 of those Chemical G thingies!",
    "extra": "",
    "itemId": 914,
    "count": 2000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Chemical G"
   },
   {
    "step": 2,
    "text": "I challenge you to bring me 3 of those Robotic Lock thingies!",
    "extra": "",
    "itemId": 2950,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Robotic Lock"
   },
   {
    "step": 3,
    "text": "You must crush 5,000 blocks! Destroy!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 5000,
    "deliverEmpty": "You are not yet worthy!",
    "deliverReady": "I have slain them all!"
   },
   {
    "step": 4,
    "text": "I challenge you to bring me 600 of those Robot Wants Dubstep thingies!",
    "extra": "",
    "itemId": 254,
    "count": 600,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Robot Wants Dubstep"
   },
   {
    "step": 5,
    "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
    "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 50000,
    "deliverEmpty": "I will go plant more!",
    "deliverReady": "I have planted them all!"
   },
   {
    "step": 6,
    "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 28,
    "deliverEmpty": "I will quest onward!",
    "deliverReady": "I am talented!"
   },
   {
    "step": 7,
    "text": "I challenge you to bring me 10 of those Edison Zoomster thingies!",
    "extra": "",
    "itemId": 1274,
    "count": 10,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Edison Zoomster"
   },
   {
    "step": 8,
    "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 10000,
    "deliverEmpty": "I'm on my way!",
    "deliverReady": "I have learned!"
   },
   {
    "step": 9,
    "text": "I challenge you to bring me 1,000 of those High Tech Block thingies!",
    "extra": "",
    "itemId": 324,
    "count": 1000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" High Tech Block"
   },
   {
    "step": 10,
    "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
    "extra": "",
    "itemId": null,
    "count": 100000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + fixint(adaBrp) + \" Gems"
   },
   {
    "step": 11,
    "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go smash more!",
    "deliverReady": "No blocks can beat me!"
   },
   {
    "step": 12,
    "text": "Do some good for the world. Save 100 ailing Growtopians by performing surgery!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 100,
    "deliverEmpty": "You haven't helped enough!",
    "deliverReady": "Saving lives is what I do"
   },
   {
    "step": 13,
    "text": "I need you to pick up some groceries for me. Collect 1,000 items from Providers.",
    "extra": "\\nadd_label|small|`o(Providers are items like Science Stations and Cows, that give you an item on a regular basis)|left|",
    "itemId": null,
    "count": null,
    "target": 1000,
    "deliverEmpty": "I'm on my way!",
    "deliverReady": "I'm a cow-puncher!"
   },
   {
    "step": 14,
    "text": "I challenge you to bring me 3 of those Bride Of Reanimator Remote thingies!",
    "extra": "",
    "itemId": 1250,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Bride Of Reanimator Remote"
   },
   {
    "step": 15,
    "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go pick fruit!",
    "deliverReady": "The fruit is no more!"
   },
   {
    "step": 16,
    "text": "I challenge you to bring me 1 of those Mint Julep thingies!",
    "extra": "",
    "itemId": 1602,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Mint Julep"
   },
   {
    "step": 17,
    "text": "I challenge you to bring me 5 of those Kerjigger Thingies!",
    "extra": "",
    "itemId": 1354,
    "count": 5,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Kerjigger"
   },
   {
    "step": 18,
    "text": "I challenge you to bring me 5 of those Doohickey thingies!",
    "extra": "",
    "itemId": 1396,
    "count": 5,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Doohickey"
   },
   {
    "step": 19,
    "text": "I challenge you to bring me 5 of those Doodad thingies!",
    "extra": "",
    "itemId": 1492,
    "count": 5,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Doodad"
   },
   {
    "step": 20,
    "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
    "extra": "",
    "itemId": 1794,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Legendary Orb"
   }
  ]
 },
 {
  "id": "heavens",
  "title": "Quest For Heavens",
  "icon": 1790,
  "dialog": "legendary_wizard",
  "steps": [
   {
    "step": 1,
    "text": "I challenge you to bring me 1,000 of those Clouds thingies!",
    "extra": "",
    "itemId": 728,
    "count": 1000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Clouds"
   },
   {
    "step": 2,
    "text": "I challenge you to bring me 1 of those Pegasus Wings thingies!",
    "extra": "",
    "itemId": 9760,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Pegasus Wings"
   },
   {
    "step": 3,
    "text": "You must crush 5,000 blocks! Destroy!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 5000,
    "deliverEmpty": "You are not yet worthy!",
    "deliverReady": "I have slain them all!"
   },
   {
    "step": 4,
    "text": "I challenge you to bring me 600 of those Fairy Wings thingies!",
    "extra": "",
    "itemId": 156,
    "count": 600,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Fairy Wings"
   },
   {
    "step": 5,
    "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
    "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 50000,
    "deliverEmpty": "I will go plant more!",
    "deliverReady": "I have planted them all!"
   },
   {
    "step": 6,
    "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 28,
    "deliverEmpty": "I will quest onward!",
    "deliverReady": "I am talented!"
   },
   {
    "step": 7,
    "text": "I challenge you to bring me 3 of those Bubble Wings thingies!",
    "extra": "",
    "itemId": 1550,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Bubble Wings"
   },
   {
    "step": 8,
    "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 10000,
    "deliverEmpty": "I'm on my way!",
    "deliverReady": "I have learned!"
   },
   {
    "step": 9,
    "text": "I challenge you to bring me 800 of those Crimson Eagle Wings thingies!",
    "extra": "",
    "itemId": 678,
    "count": 800,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Crimson Eagle Wings"
   },
   {
    "step": 10,
    "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
    "extra": "",
    "itemId": null,
    "count": 100000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + fixint(adaBrp) + \" Gems"
   },
   {
    "step": 11,
    "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go smash more!",
    "deliverReady": "No blocks can beat me!"
   },
   {
    "step": 12,
    "text": "Do some good for the world. Save 100 ailing Growtopians by performing surgery!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 100,
    "deliverEmpty": "You haven't helped enough!",
    "deliverReady": "Saving lives is what I do"
   },
   {
    "step": 13,
    "text": "I need you to pick up some groceries for me. Collect 1,000 items from Providers.",
    "extra": "\\nadd_label|small|`o(Providers are items like Science Stations and Cows, that give you an item on a regular basis)|left|",
    "itemId": null,
    "count": null,
    "target": 1000,
    "deliverEmpty": "I'm on my way!",
    "deliverReady": "I'm a cow-puncher!"
   },
   {
    "step": 14,
    "text": "I challenge you to bring me 1 of those Pearl Butterfly Wings thingies!",
    "extra": "",
    "itemId": 12174,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Pearl Butterfly Wings"
   },
   {
    "step": 15,
    "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go pick fruit!",
    "deliverReady": "The fruit is no more!"
   },
   {
    "step": 16,
    "text": "I challenge you to bring me 3 of those Golden Angel Wings thingies!",
    "extra": "",
    "itemId": 1460,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Golden Angel Wings"
   },
   {
    "step": 17,
    "text": "I challenge you to bring me 100 of those Ripper Wings Thingies!",
    "extra": "",
    "itemId": 818,
    "count": 100,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Ripper WIngs"
   },
   {
    "step": 18,
    "text": "I challenge you to bring me 1 of those Phoenix Wings thingies!",
    "extra": "",
    "itemId": 1674,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Phoenix Wings"
   },
   {
    "step": 19,
    "text": "I challenge you to bring me 1 of those Draconic Wings thingies!",
    "extra": "",
    "itemId": 5754,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Draconic Wings"
   },
   {
    "step": 20,
    "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
    "extra": "",
    "itemId": 1794,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Legendary Orb"
   }
  ]
 },
 {
  "id": "blade",
  "title": "Quest For Blade",
  "icon": 1790,
  "dialog": "legendary_wizard",
  "steps": [
   {
    "step": 1,
    "text": "I challenge you to bring me 1,000 of those Iron Bars thingies!",
    "extra": "",
    "itemId": 684,
    "count": 1000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Iron Bars"
   },
   {
    "step": 2,
    "text": "I challenge you to bring me 10 of those Geiger Counter thingies!",
    "extra": "",
    "itemId": 2204,
    "count": 10,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Geiger Counter"
   },
   {
    "step": 3,
    "text": "You must crush 5,000 blocks! Destroy!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 5000,
    "deliverEmpty": "You are not yet worthy!",
    "deliverReady": "I have slain them all!"
   },
   {
    "step": 4,
    "text": "I challenge you to bring me 600 of those Golden Sword thingies!",
    "extra": "",
    "itemId": 604,
    "count": 600,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Golden Sword"
   },
   {
    "step": 5,
    "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
    "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 50000,
    "deliverEmpty": "I will go plant more!",
    "deliverReady": "I have planted them all!"
   },
   {
    "step": 6,
    "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 28,
    "deliverEmpty": "I will quest onward!",
    "deliverReady": "I am talented!"
   },
   {
    "step": 7,
    "text": "I challenge you to bring me 3 of those Heavenly Scythe thingies!",
    "extra": "",
    "itemId": 2386,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Heavenly Scythe"
   },
   {
    "step": 8,
    "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 10000,
    "deliverEmpty": "I'm on my way!",
    "deliverReady": "I have learned!"
   },
   {
    "step": 9,
    "text": "I challenge you to bring me 800 of those Headsman's Axe thingies!",
    "extra": "",
    "itemId": 690,
    "count": 800,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Headsman's Axe"
   },
   {
    "step": 10,
    "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
    "extra": "",
    "itemId": null,
    "count": 100000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + fixint(adaBrp) + \" Gems"
   },
   {
    "step": 11,
    "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go smash more!",
    "deliverReady": "No blocks can beat me!"
   },
   {
    "step": 12,
    "text": "I seem to have lost some mystic energy. Could you go find 100 radioactive items with a Geiger Counter? You can keep them, I just want the energy.",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 100,
    "deliverEmpty": "You haven't found enough!",
    "deliverReady": "Have some radiation"
   },
   {
    "step": 13,
    "text": "I need you to pick up some groceries for me. Collect 1,000 items from Providers.",
    "extra": "\\nadd_label|small|`o(Providers are items like Science Stations and Cows, that give you an item on a regular basis)|left|",
    "itemId": null,
    "count": null,
    "target": 1000,
    "deliverEmpty": "I'm on my way!",
    "deliverReady": "I'm a cow-puncher!"
   },
   {
    "step": 14,
    "text": "I challenge you to bring me 20 of those Flamesaber thingies!",
    "extra": "",
    "itemId": 810,
    "count": 20,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Flamesaber"
   },
   {
    "step": 15,
    "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go pick fruit!",
    "deliverReady": "The fruit is no more!"
   },
   {
    "step": 16,
    "text": "I challenge you to bring me 1 of those Golden Apple thingies!",
    "extra": "",
    "itemId": 2002,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Golden Apple"
   },
   {
    "step": 17,
    "text": "I challenge you to bring me 25 of those Carrot Sword Thingies!",
    "extra": "",
    "itemId": 2908,
    "count": 25,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Carrot Sword"
   },
   {
    "step": 18,
    "text": "I challenge you to bring me 1 of those Black Balrog's Tail Thingies!",
    "extra": "",
    "itemId": 10334,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Black Balrog's Tail"
   },
   {
    "step": 19,
    "text": "I challenge you to bring me 1,000 of those Sword thingies!",
    "extra": "",
    "itemId": 94,
    "count": 1000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Sword"
   },
   {
    "step": 20,
    "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
    "extra": "",
    "itemId": 1794,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Legendary Orb"
   }
  ]
 },
 {
  "id": "candour",
  "title": "Quest For Candour",
  "icon": 1790,
  "dialog": "legendary_wizard",
  "steps": [
   {
    "step": 1,
    "text": "I challenge you to bring me 2,000 of those Chemical Y thingies!",
    "extra": "",
    "itemId": 924,
    "count": 2000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Chemical Y"
   },
   {
    "step": 2,
    "text": "I challenge you to bring me 50 of those Adventurer's Whip thingies!",
    "extra": "",
    "itemId": 4778,
    "count": 50,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Adventurer's Whip"
   },
   {
    "step": 3,
    "text": "You must crush 5,000 blocks! Destroy!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 5000,
    "deliverEmpty": "You are not yet worthy!",
    "deliverReady": "I have slain them all!"
   },
   {
    "step": 4,
    "text": "I challenge you to bring me 1000 of those Golden Block thingies!",
    "extra": "",
    "itemId": 260,
    "count": 1000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Golden Block"
   },
   {
    "step": 5,
    "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
    "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 50000,
    "deliverEmpty": "I will go plant more!",
    "deliverReady": "I have planted them all!"
   },
   {
    "step": 6,
    "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 28,
    "deliverEmpty": "I will quest onward!",
    "deliverReady": "I am talented!"
   },
   {
    "step": 7,
    "text": "I challenge you to bring me 10 of those Super Squirt Gun Jetpack thingies!",
    "extra": "",
    "itemId": 4880,
    "count": 10,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Super Squirt Gun Jetpack"
   },
   {
    "step": 8,
    "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 10000,
    "deliverEmpty": "I'm on my way!",
    "deliverReady": "I have learned!"
   },
   {
    "step": 9,
    "text": "I challenge you to bring me 5 of those Soul Stones thingies!",
    "extra": "",
    "itemId": 5202,
    "count": 5,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Soul Stones"
   },
   {
    "step": 10,
    "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
    "extra": "",
    "itemId": null,
    "count": 100000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + fixint(adaBrp) + \" Gems"
   },
   {
    "step": 11,
    "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go smash more!",
    "deliverReady": "No blocks can beat me!"
   },
   {
    "step": 12,
    "text": "I seem to have lost some mystic energy. Could you go find 100 radioactive items with a Geiger Counter? You can keep them, I just want the energy.",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 100,
    "deliverEmpty": "You haven't found enough!",
    "deliverReady": "Have some radiation"
   },
   {
    "step": 13,
    "text": "I hate fish. Could you go catch 2,500lbs of fish? You can keep them, I just wanna know they suffered.",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 2500,
    "deliverEmpty": "Get them no-good fish!",
    "deliverReady": "I caught em!"
   },
   {
    "step": 14,
    "text": "I challenge you to bring me 3 of those Celestial Lance thingies!",
    "extra": "",
    "itemId": 5276,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Celestial Lance"
   },
   {
    "step": 15,
    "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go pick fruit!",
    "deliverReady": "The fruit is no more!"
   },
   {
    "step": 16,
    "text": "I challenge you to bring me 3 of those Hooves of Cernunnos thingies!",
    "extra": "",
    "itemId": 10678,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Hooves of Cernunnos"
   },
   {
    "step": 17,
    "text": "I challenge you to bring me 3 of those Golden Talaria Thingies!",
    "extra": "",
    "itemId": 5650,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Golden Talaria"
   },
   {
    "step": 18,
    "text": "I challenge you to bring me 1 of those Ultra Trophy 3000 thingies!",
    "extra": "",
    "itemId": 394,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Ultra Trophy 3000"
   },
   {
    "step": 19,
    "text": "I challenge you to bring me 3 of those Ancestral Totems of Wisdom thingies!",
    "extra": "",
    "itemId": 5078,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Ancestral Totems of Wisdom"
   },
   {
    "step": 20,
    "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
    "extra": "",
    "itemId": 1794,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Legendary Orb"
   }
  ]
 },
 {
  "id": "thesky",
  "title": "Quest For The Sky",
  "icon": 1790,
  "dialog": "legendary_wizard",
  "steps": [
   {
    "step": 1,
    "text": "I challenge you to bring me 2,000 of those Obsidian thingies!",
    "extra": "",
    "itemId": 5042,
    "count": 2000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Obsidian"
   },
   {
    "step": 2,
    "text": "I challenge you to bring me 100 of those Fossil thingies!",
    "extra": "",
    "itemId": 3936,
    "count": 100,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Fossil"
   },
   {
    "step": 3,
    "text": "You must crush 5,000 blocks! Destroy!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 5000,
    "deliverEmpty": "You are not yet worthy!",
    "deliverReady": "I have slain them all!"
   },
   {
    "step": 4,
    "text": "I challenge you to bring me 1,000 of those Knight Helmet thingies!",
    "extra": "",
    "itemId": 1736,
    "count": 1000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Knight Helmet"
   },
   {
    "step": 5,
    "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
    "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 50000,
    "deliverEmpty": "I will go plant more!",
    "deliverReady": "I have planted them all!"
   },
   {
    "step": 6,
    "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 28,
    "deliverEmpty": "I will quest onward!",
    "deliverReady": "I am talented!"
   },
   {
    "step": 7,
    "text": "I challenge you to bring me 10 of those Blanket Cape thingies!",
    "extra": "",
    "itemId": 2982,
    "count": 10,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Blanket Cape"
   },
   {
    "step": 8,
    "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 10000,
    "deliverEmpty": "I'm on my way!",
    "deliverReady": "I have learned!"
   },
   {
    "step": 9,
    "text": "I challenge you to bring me 800 of those Blazing Electro Wing thingies!",
    "extra": "",
    "itemId": 1936,
    "count": 800,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Blazing Electro Wing"
   },
   {
    "step": 10,
    "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
    "extra": "",
    "itemId": null,
    "count": 100000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + fixint(adaBrp) + \" Gems"
   },
   {
    "step": 11,
    "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go smash more!",
    "deliverReady": "No blocks can beat me!"
   },
   {
    "step": 12,
    "text": "Do some good for the world. Save 100 ailing Growtopians by performing surgery!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 100,
    "deliverEmpty": "You haven't helped enough!",
    "deliverReady": "Saving lives is what I do"
   },
   {
    "step": 13,
    "text": "I hate fish. Could you go catch 2,500lbs of fish? You can keep them, I just wanna know they suffered.",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 2500,
    "deliverEmpty": "Get them no-good fish!",
    "deliverReady": "I caught em!"
   },
   {
    "step": 14,
    "text": "I challenge you to bring me 10 of those Autumn Wing thingies!",
    "extra": "",
    "itemId": 1824,
    "count": 10,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Autumn Wing"
   },
   {
    "step": 15,
    "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go pick fruit!",
    "deliverReady": "The fruit is no more!"
   },
   {
    "step": 16,
    "text": "I challenge you to bring me 1 of those Golden Dragon Statue thingies!",
    "extra": "",
    "itemId": 4302,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Golden Dragon Statue"
   },
   {
    "step": 17,
    "text": "I challenge you to bring me 5 of those Chaos Dragon Thingies!",
    "extra": "",
    "itemId": 7762,
    "count": 5,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Chaos Dragon"
   },
   {
    "step": 18,
    "text": "I challenge you to bring me 1 of those Draconic Wing thingies!",
    "extra": "",
    "itemId": 5754,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Draconic Wing"
   },
   {
    "step": 19,
    "text": "I challenge you to bring me 10 of those Dragon Knight's Chestplate thingies!",
    "extra": "",
    "itemId": 7728,
    "count": 10,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Dragon Knight's Chestplate"
   },
   {
    "step": 20,
    "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
    "extra": "",
    "itemId": 1794,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Legendary Orb"
   }
  ]
 },
 {
  "id": "theowl",
  "title": "Quest For The Owl",
  "icon": 1790,
  "dialog": "legendary_wizard",
  "steps": [
   {
    "step": 1,
    "text": "I challenge you to bring me 2,000 of those Clouds Wallpaper thingies!",
    "extra": "",
    "itemId": 8206,
    "count": 2000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Clouds Wallpaper"
   },
   {
    "step": 2,
    "text": "I challenge you to bring me 1,500 of those Fissure thingies!",
    "extra": "",
    "itemId": 5032,
    "count": 1500,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Fissure"
   },
   {
    "step": 3,
    "text": "You must crush 5,000 blocks! Destroy!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 5000,
    "deliverEmpty": "You are not yet worthy!",
    "deliverReady": "I have slain them all!"
   },
   {
    "step": 4,
    "text": "I challenge you to bring me 50 of those Owl Mask thingies!",
    "extra": "",
    "itemId": 10160,
    "count": 50,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Owl Mask"
   },
   {
    "step": 5,
    "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
    "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 50000,
    "deliverEmpty": "I will go plant more!",
    "deliverReady": "I have planted them all!"
   },
   {
    "step": 6,
    "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 28,
    "deliverEmpty": "I will quest onward!",
    "deliverReady": "I am talented!"
   },
   {
    "step": 7,
    "text": "I challenge you to bring me 50 of those Alaskan King Crab Crown thingies!",
    "extra": "",
    "itemId": 11152,
    "count": 50,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Alaskan King Crab Crown"
   },
   {
    "step": 8,
    "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 10000,
    "deliverEmpty": "I'm on my way!",
    "deliverReady": "I have learned!"
   },
   {
    "step": 9,
    "text": "I challenge you to bring me 10 of those Sun Shooter Bow thingies!",
    "extra": "",
    "itemId": 10130,
    "count": 10,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Sun Shooter Bow"
   },
   {
    "step": 10,
    "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
    "extra": "",
    "itemId": null,
    "count": 100000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + fixint(adaBrp) + \" Gems"
   },
   {
    "step": 11,
    "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go smash more!",
    "deliverReady": "No blocks can beat me!"
   },
   {
    "step": 12,
    "text": "Do some good for the world. Save 100 ailing Growtopians by performing surgery!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 100,
    "deliverEmpty": "You haven't helped enough!",
    "deliverReady": "Saving lives is what I do"
   },
   {
    "step": 13,
    "text": "I hate fish. Could you go catch 2,500lbs of fish? You can keep them, I just wanna know they suffered.",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 3000,
    "deliverEmpty": "Get them no-good fish!",
    "deliverReady": "I caught em!"
   },
   {
    "step": 14,
    "text": "I challenge you to bring me 1 of those Golden Silk Scarf thingies!",
    "extra": "",
    "itemId": 10634,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Golden Silk Scarf"
   },
   {
    "step": 15,
    "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go pick fruit!",
    "deliverReady": "The fruit is no more!"
   },
   {
    "step": 16,
    "text": "I challenge you to bring me 2 of those Snow Leopard Tail thingies!",
    "extra": "",
    "itemId": 7416,
    "count": 2,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Snow Leopard Tail"
   },
   {
    "step": 17,
    "text": "I challenge you to bring me 3 of those Ultraviolet Aura Thingies!",
    "extra": "",
    "itemId": 11050,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Ultraviolet Aura"
   },
   {
    "step": 18,
    "text": "I challenge you to bring me 1 of those Lil Growpeep's Baaaa Blaster thingies!",
    "extra": "",
    "itemId": 10724,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Lil Growpeep's Baaaa Blaster"
   },
   {
    "step": 19,
    "text": "I challenge you to bring me 1 of those Draconic Soul Aura thingies!",
    "extra": "",
    "itemId": 10576,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Draconic Soul Aura"
   },
   {
    "step": 20,
    "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
    "extra": "",
    "itemId": 1794,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Legendary Orb"
   }
  ]
 },
 {
  "id": "mech",
  "title": "Quest For The Mech",
  "icon": 1790,
  "dialog": "legendary_wizard",
  "steps": [
   {
    "step": 1,
    "text": "I challenge you to bring me 2,000 of those Dwarven Background thingies!",
    "extra": "",
    "itemId": 9390,
    "count": 2000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Dwarven Background"
   },
   {
    "step": 2,
    "text": "I challenge you to bring me 2,000 of those Lava Lamp thingies!",
    "extra": "",
    "itemId": 5044,
    "count": 2000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Lava Lamp"
   },
   {
    "step": 3,
    "text": "You must crush 5,000 blocks! Destroy!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 5000,
    "deliverEmpty": "You are not yet worthy!",
    "deliverReady": "I have slain them all!"
   },
   {
    "step": 4,
    "text": "I challenge you to bring me 600 of those Floating Hand thingies!",
    "extra": "",
    "itemId": 10786,
    "count": 600,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Floating Hand"
   },
   {
    "step": 5,
    "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
    "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 50000,
    "deliverEmpty": "I will go plant more!",
    "deliverReady": "I have planted them all!"
   },
   {
    "step": 6,
    "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 28,
    "deliverEmpty": "I will quest onward!",
    "deliverReady": "I am talented!"
   },
   {
    "step": 7,
    "text": "I challenge you to bring me 15 of those Monster Truck thingies!",
    "extra": "",
    "itemId": 8952,
    "count": 15,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Monster Truck"
   },
   {
    "step": 8,
    "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 10000,
    "deliverEmpty": "I'm on my way!",
    "deliverReady": "I have learned!"
   },
   {
    "step": 9,
    "text": "I challenge you to bring me 10 of those Matrix Aura thingies!",
    "extra": "",
    "itemId": 10332,
    "count": 10,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Matrix Aura"
   },
   {
    "step": 10,
    "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
    "extra": "",
    "itemId": null,
    "count": 100000,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + fixint(adaBrp) + \" Gems"
   },
   {
    "step": 11,
    "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go smash more!",
    "deliverReady": "No blocks can beat me!"
   },
   {
    "step": 12,
    "text": "I seem to have lost some mystic energy. Could you go find 100 radioactive items with a Geiger Counter? You can keep them, I just want the energy.",
    "extra": "",
    "itemId": null,
    "count": null,
    "target": 100,
    "deliverEmpty": "You haven't found enough!",
    "deliverReady": "Have some radiation"
   },
   {
    "step": 13,
    "text": "I need you to pick up some groceries for me. Collect 1,000 items from Providers.",
    "extra": "\\nadd_label|small|`o(Providers are items like Science Stations and Cows, that give you an item on a regular basis)|left|",
    "itemId": null,
    "count": null,
    "target": 1000,
    "deliverEmpty": "I'm on my way!",
    "deliverReady": "I'm a cow-puncher!"
   },
   {
    "step": 14,
    "text": "I challenge you to bring me 3 of those Spike Juice thingies!",
    "extra": "",
    "itemId": 1662,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Spike Juice"
   },
   {
    "step": 15,
    "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
    "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
    "itemId": null,
    "count": null,
    "target": 100000,
    "deliverEmpty": "I will go pick fruit!",
    "deliverReady": "The fruit is no more!"
   },
   {
    "step": 16,
    "text": "I challenge you to bring me 3 of those Ambu-Lance thingies!",
    "extra": "",
    "itemId": 11076,
    "count": 3,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Ambu-Lance"
   },
   {
    "step": 17,
    "text": "I challenge you to bring me 1 of those Mining Mech Thingies!",
    "extra": "",
    "itemId": 9376,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Mining Mech"
   },
   {
    "step": 18,
    "text": "I challenge you to bring me 1 of those Phoenix Armor thingies!",
    "extra": "",
    "itemId": 11008,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Phoenix Armor"
   },
   {
    "step": 19,
    "text": "I challenge you to bring me 1 of those Volcanic Cape thingies!",
    "extra": "",
    "itemId": 10806,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Volcanic Cape"
   },
   {
    "step": 20,
    "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
    "extra": "",
    "itemId": 1794,
    "count": 1,
    "target": null,
    "deliverEmpty": "You have none to deliver!",
    "deliverReady": "Deliver \" + to_string(adaBrp) + \" Legendary Orb"
   }
  ]
 }
];
