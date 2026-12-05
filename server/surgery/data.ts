// Patient presets for ReuGT World.h setstats() cases 0..30.
export interface SurgeryCase {
  fixed?: boolean; bleeding?: number; broken?: number; shattered?: number; incneeded?: number;
  sounded?: boolean; fixable?: boolean; flu?: boolean; temp?: number; fever?: number; pulse?: number;
  heart?: number; dirt?: number; site?: number; labworked?: boolean; antibs?: number;
  pretext?: string; fixtext?: string; postext?: string; scantext?: string; tooltext?: string; endtext?: string; surgery_name?: string;
  [k: string]: unknown;
}
export const SURGERY_CASES: Record<number, SurgeryCase> = {
 "0": {
  "fixed": true,
  "bleeding": 1,
  "broken": 1,
  "pretext": "Patient broke his arm.",
  "scantext": "a broken arm! You found 1 broken bone.",
  "surgery_name": "a broken arm."
 },
 "1": {
  "fixed": true,
  "bleeding": 1,
  "broken": 1,
  "shattered": 1,
  "pretext": "Patient broke his leg.",
  "scantext": "a broken leg! You found 1 broken bone and 1 shattered bone.",
  "surgery_name": "a broken leg."
 },
 "2": {
  "fixed": true,
  "flu": true,
  "temp": 104.6,
  "fever": 2.5,
  "dirt": 6,
  "pretext": "Patient is showing signs of the bird flu.",
  "scantext": "bird flu!",
  "surgery_name": "a bird flu!"
 },
 "3": {
  "fixed": true,
  "flu": true,
  "temp": 101.6,
  "fever": 3.6,
  "dirt": 6,
  "pretext": "Patient is showing signs of the turtle flu.",
  "scantext": "turtle flu!",
  "surgery_name": "a turtle flu!"
 },
 "4": {
  "fixed": true,
  "flu": true,
  "temp": 107.6,
  "fever": 2.4,
  "pretext": "Patient is showing signs of the monkey flu.",
  "scantext": "monkey flu!",
  "surgery_name": "a monkey flu!"
 },
 "5": {
  "sounded": true,
  "incneeded": 1,
  "pretext": "Patient wants a nose job.",
  "fixtext": "You have cut into nasal area.",
  "postext": "You rearranged their face!",
  "surgery_name": "a nose job."
 },
 "6": {
  "incneeded": 1,
  "scantext": "a lung tumor!",
  "pretext": "Patient has a tumor in their lung.",
  "fixtext": "The lungs are now exposed.",
  "postext": "You excised the tumor!",
  "surgery_name": "a lung tumor!"
 },
 "7": {
  "incneeded": 2,
  "scantext": "a heart attack!",
  "pretext": "Patient had a heart attack.",
  "fixtext": "The heart is now exposed for operating.",
  "postext": "You grafted in some nice new arteries!",
  "surgery_name": "a heart attack!"
 },
 "8": {
  "incneeded": 5,
  "scantext": "a brain tumor!",
  "pretext": "Patient has a brain tumor, deep inside.",
  "fixtext": "You've finally found the tumor!",
  "postext": "You excised the tumor!",
  "surgery_name": "a brain tumor!"
 },
 "9": {
  "incneeded": 2,
  "temp": 104.6,
  "fever": 0.6,
  "pulse": 30,
  "scantext": "a liver infection!",
  "pretext": "Patient has a liver infection.",
  "fixtext": "You've accessed the liver.",
  "postext": "You treated the source of the infection!",
  "surgery_name": "a liver infection!"
 },
 "10": {
  "incneeded": 2,
  "temp": 101.6,
  "fever": 1.2,
  "scantext": "kidney failure!",
  "pretext": "Patient suffers from kidney failure.",
  "fixtext": "You now have access to the bad kidney.",
  "postext": "You popped in a fresh new kidney!",
  "surgery_name": "kidney failure!"
 },
 "11": {
  "incneeded": 3,
  "temp": 104.6,
  "fever": 1.2,
  "pulse": 30,
  "scantext": "appendicitis!",
  "pretext": "Patient suffers from appendicitis.",
  "fixtext": "You now have access to the appendix.",
  "postext": "You yanked out the appendix!",
  "surgery_name": "appendicitis!"
 },
 "12": {
  "incneeded": 2,
  "temp": 101.6,
  "bleeding": 1,
  "dirt": 6,
  "scantext": "swallowed World Lock!",
  "pretext": "Patient has swallowed a world lock.",
  "fixtext": "You've opened the stomach.",
  "postext": "You got the lock out!",
  "surgery_name": "a swallowed World Lock!"
 },
 "13": {
  "incneeded": 3,
  "temp": 100.4,
  "scantext": "a herniated disc!",
  "pretext": "Patient's spine is damaged.",
  "fixtext": "You've opened up the vertebrae.",
  "postext": "You repaired the disc!",
  "surgery_name": "a herniated disc!"
 },
 "14": {
  "incneeded": 2,
  "temp": 100.58,
  "dirt": 6,
  "bleeding": 1,
  "shattered": 4,
  "scantext": "broken everything! You found 4 shattered bones.",
  "pretext": "Patient was run over by a truck.",
  "fixtext": "You've found gravel in the knees.",
  "postext": "You removed the gravel!",
  "surgery_name": "a broken everything!"
 },
 "15": {
  "incneeded": 1,
  "pulse": 20,
  "dirt": 6,
  "bleeding": 4,
  "scantext": "a serious head injury!",
  "pretext": "Patient has a serious head injury.",
  "fixtext": "You've opened the skull.",
  "postext": "You reduced the swelling!",
  "surgery_name": "a serious head injury!"
 },
 "16": {
  "incneeded": 2,
  "pulse": 30,
  "dirt": 10,
  "bleeding": 3,
  "broken": 2,
  "shattered": 1,
  "scantext": "serious trauma! You found 2 broken bones and 1 shattered bone.",
  "pretext": "Patient suffered serious trauma with a punctured lung.",
  "fixtext": "You found the lung puncture.",
  "postext": "You repaired it.",
  "surgery_name": "a serious trauma!"
 },
 "17": {
  "incneeded": 3,
  "pulse": 30,
  "dirt": 10,
  "bleeding": 4,
  "broken": 2,
  "shattered": 2,
  "scantext": "massive trauma! You found 2 broken bones and 2 shattered bones.",
  "pretext": "Patient suffered massive trauma with internal bleeding.",
  "fixtext": "You found the internal bleed.",
  "postext": "You cauterized it.",
  "surgery_name": "a massive trauma!"
 },
 "18": {
  "incneeded": 1,
  "dirt": 15,
  "scantext": "torn punching muscle!",
  "pretext": "Patient has a torn punching muscle.",
  "fixtext": "You've accessed the arm muscles. ",
  "postext": "You patched the torn punching muscle! They should be back to punching in no time.",
  "surgery_name": "a torn punching muscle!"
 },
 "19": {
  "fixable": false,
  "incneeded": 2,
  "temp": 98.6,
  "dirt": 0,
  "fever": 0,
  "bleeding": 1,
  "scantext": "gem cuts!",
  "pretext": "Patient is bleeding from multiple gem-induced cuts.",
  "fixtext": "You've examined the wounds.",
  "postext": "You've stitches the gem cuts closed and stopped the bleeding.",
  "surgery_name": "gem cuts!"
 },
 "20": {
  "fixable": false,
  "incneeded": 1,
  "temp": 104.6,
  "pulse": 20,
  "shattered": 1,
  "dirt": 5,
  "scantext": "Grumbleteeth! You found 1 shattered bones.",
  "pretext": "Patient's teeth are chattering They sound angry.",
  "fixtext": "You removed grumbleteeth",
  "postext": "You've replaced the patient's angriest teeth and quited",
  "surgery_name": "Grumbleteeth!"
 },
 "21": {
  "fixable": false,
  "temp": 98.6,
  "incneeded": 2,
  "heart": 0,
  "fever": 1.56,
  "dirt": 10,
  "shattered": 2,
  "scantext": "chicken feet! You found 2 shattered bones.",
  "pretext": "Patient feet have turned into chicken toes.",
  "fixtext": "You've insvestigated the feet.",
  "postext": "You fixed the patient feet. They look like normal blocky toes again!",
  "surgery_name": "chicken feet!"
 },
 "22": {
  "fixable": false,
  "incneeded": 1,
  "shattered": 2,
  "temp": 107.6,
  "fever": 1.2,
  "dirt": 2,
  "scantext": "Broken Heart! You found 2 shattered bones.",
  "pretext": "Patient suffered from a Broken Heart.",
  "fixtext": "You've revealed the heart.",
  "postext": "You've repaired the fractured in the patient's heart",
  "surgery_name": "Broken heart!"
 },
 "23": {
  "incneeded": 2,
  "temp": 100.58,
  "shattered": 1,
  "fever": 0.8,
  "dirt": 10,
  "bleeding": 5,
  "scantext": "brain worms! You found 1 Shattered bone.",
  "pretext": "You've exposed the brain.",
  "fixtext": "You made a neat incision.",
  "postext": "You've shut down the worm party in the patient brain and cleared away their trash.",
  "surgery_name": "brain worms!"
 },
 "24": {
  "incneeded": 0,
  "fixable": false,
  "temp": 98.6,
  "dirt": 0,
  "broken": 6,
  "shattered": 2,
  "bleeding": 1,
  "scantext": "ecto bones! You found 6 Broken bones and 2 Shattered bones.",
  "pretext": "You've exposed the ribs",
  "fixtext": "You made an incision",
  "postext": "You pinned down all patient major bones and dyed them back to their normal color.",
  "surgery_name": "ecto bones!"
 },
 "25": {
  "fixable": false,
  "pulse": 20,
  "temp": 104.6,
  "fever": 1.98,
  "shattered": 1,
  "incneeded": 2,
  "scantext": "Moldy Guts! You found 1 shattered bone.",
  "pretext": "Patient suffers from Moldy Guts.",
  "fixtext": "You've openned the abdomen.",
  "postext": "You'e cleaned out the patient's internal organs and applied a light air freshener",
  "surgery_name": "Moldy Guts!"
 },
 "26": {
  "fixable": false,
  "incneeded": 3,
  "temp": 101.6,
  "fever": 2,
  "dirt": 10,
  "bleeding": 3,
  "scantext": "fatty liver!",
  "pretext": "Patient suffered fatty liver.",
  "fixtext": "Patient poor diet has led to a high degree of fat build-up in their liver",
  "postext": "You pickup it.",
  "surgery_name": "fatty liver!"
 },
 "27": {
  "fixed": false,
  "incneeded": 3,
  "temp": 105.6,
  "broken": 2,
  "fever": 2.6,
  "dirt": 10,
  "bleeding": 3,
  "scantext": "Chaos Infection! You found 2 Broken bones.",
  "pretext": "Patient suffered chaos infection.",
  "fixtext": "Patient poor diet has led to a high degree of fat build-up in their liver",
  "postext": "You removed it.",
  "surgery_name": "Chaos Infection!"
 },
 "28": {
  "fixed": false,
  "incneeded": 3,
  "temp": 100.1,
  "broken": 2,
  "fever": 3.1,
  "sleep": 3,
  "shattered": 2,
  "dirt": 10,
  "bleeding": 3,
  "scantext": "Lupus! You found 2 Broken bones.",
  "pretext": "Patient suffered lupus.",
  "fixtext": "Chance of patient tearing skin, adding one extra incision",
  "postext": "You removed it.",
  "surgery_name": "Lupus!"
 },
 "29": {
  "fixed": true,
  "flu": true,
  "temp": 107.6,
  "fever": 2.5,
  "dirt": 6,
  "pretext": "Patient is showing signs of the COVID-19.",
  "scantext": "COVID-19!",
  "surgery_name": "a COVID-19!"
 },
 "30": {
  "incneeded": 7,
  "temp": 102.6,
  "fever": 0.6,
  "scantext": "a Ebola! Patient is having seizure.",
  "pretext": "Patient has Ebola.",
  "fixtext": "You've finally cured the seizure!",
  "postext": "You made the pacient experience a seizure!",
  "surgery_name": "a Ebola!"
 }
};
