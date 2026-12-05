import { SERVER_NAME } from "../config/branding";
import type { PlayerSession } from "../database/peer";
import { currentDailyEvent, gazetteDateLabel } from "../events/daily_event";
import { OnDialogRequest } from "./OnDialogRequest";

/** MagnoliaPS Gazette: the native news banner (1024x256, same as Growtopia) + daily event. */
export function RequestGazette(session: PlayerSession): void {
  const now = new Date();
  const event = currentDailyEvent(now);
  const lines = [
    "set_default_color|`o",
    "add_label_with_icon|big|`wThe `2" + SERVER_NAME + " `wGazette``|left|14742|",
    "add_image_button||interface/large/news_banner.rttex|bannerlayout|||",
    "add_spacer|small|",
    "add_label|big|`w" + gazetteDateLabel(now) + "``: ```5" + event.name + "!``|left|",
    "add_textbox|`o" + event.gazetteMessage + "|left|",
    "add_spacer|small|",
    "add_label_with_icon|small|`2NEW``: `w" + SERVER_NAME + " has officially released! Thank you for playing and being part of our community. More updates and events are on the way!|left|482|",
    "add_spacer|small|",
    "add_button|gazette_close|`wClose``|noflags|0|0|",
    "add_quick_exit|",
    "end_dialog|gazette|||",
  ];

  OnDialogRequest(session, lines.join("\n"));
}
