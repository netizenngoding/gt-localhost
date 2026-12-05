export type DailyEvent = {
  name: string;
  consoleMessage: string;
  gazetteMessage: string;
};

// Index matches Date#getDay() (Sunday = 0), the same clock used by world events.
const DAILY_EVENTS: readonly DailyEvent[] = [
  {
    name: "Fishing Day",
    consoleMessage: "`3Today is Fishing Day!`` Catch a fish and receive `2extra lb``.",
    gazetteMessage: "Catch a fish and receive `2extra lb``.",
  },
  {
    name: "Trees Day",
    consoleMessage: "`3Today is Trees Day!`` 50% higher chance to get `2extra block`` from harvesting tree.",
    gazetteMessage: "50% higher chance to get `2extra block`` from harvesting tree.",
  },
  {
    name: "Breaking Day",
    consoleMessage: "`3Today is Breaking Day!`` 15% higher chance to get `2extra seed``.",
    gazetteMessage: "15% higher chance to get `2extra seed``.",
  },
  {
    name: "Geiger Day",
    consoleMessage: "`3Today is Geiger Day!`` Higher chance of getting a `2better Geiger prize`` & Irradiated mod will last only `210 minutes``.",
    gazetteMessage: "Higher chance of getting a `2better Geiger prize`` & Irradiated mod will last only `210 minutes``.",
  },
  {
    name: "Tasks Day",
    consoleMessage: "`3Today is Tasks Day!`` Get extra `210`` points for completing a task.",
    gazetteMessage: "Get extra `210`` points for completing a task.",
  },
  {
    name: "Gems Day",
    consoleMessage: "`3Today is Gems Day!`` 50% higher chance to get `2extra`` gem drop.",
    gazetteMessage: "50% higher chance to get `2extra`` gem drop.",
  },
  {
    name: "Surgery Day",
    consoleMessage: "`3Today is Surgery Day!`` Malpractice takes `215 minutes`` and Recovering takes `230 minutes`` & receive `2different prizes``.",
    gazetteMessage: "Malpractice takes `215 minutes`` and Recovering takes `230 minutes`` & receive `2different prizes``.",
  },
];

export function currentDailyEvent(now = new Date()): DailyEvent {
  return DAILY_EVENTS[now.getDay()];
}

export function gazetteDateLabel(now = new Date()): string {
  const day = now.getDate();
  const month = new Intl.DateTimeFormat("en-US", { month: "long" }).format(now);
  const mod100 = day % 100;
  const suffix =
    mod100 >= 11 && mod100 <= 13
      ? "th"
      : day % 10 === 1
        ? "st"
        : day % 10 === 2
          ? "nd"
          : day % 10 === 3
            ? "rd"
            : "th";
  return `${month} ${day}${suffix}`;
}