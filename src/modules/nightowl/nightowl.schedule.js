export const NIGHTOWL_CATEGORIES = [
  "Loneliness & Feelings",
  "Stress & Overthinking",
  "Study & Exam Stress",
  "Career & Future",
  "Relationship & Feelings",
  "Family Pressure",
  "Life Goals",
  "Need Advice",
  "Late Night Adda",
  "Funny & Random",
];

const TIMEZONE = "Asia/Dhaka";

const getDhakaParts = (date = new Date()) => {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    hour: Number(map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
  };
};

export const getNightOwlScheduleState = (now = new Date()) => {
  const { hour, minute, second } = getDhakaParts(now);
  const secOfDay = hour * 3600 + minute * 60 + second;

  const countdownStart = 21 * 3600 + 30 * 60; // 21:30:00
  const activeStart = 22 * 3600; // 22:00:00
  const closingStart = 3 * 3600 + 59 * 60 + 50; // 03:59:50
  const closeAt = 4 * 3600; // 04:00:00

  let phase = "closed";
  let canMatch = false;
  let secondsUntilNextPhase = 0;

  if (secOfDay >= countdownStart && secOfDay < activeStart) {
    phase = "countdown";
    secondsUntilNextPhase = activeStart - secOfDay;
  } else if (secOfDay >= activeStart || secOfDay < closingStart) {
    phase = "active";
    canMatch = true;
    secondsUntilNextPhase =
      secOfDay >= activeStart ? 24 * 3600 - secOfDay + closingStart : closingStart - secOfDay;
  } else if (secOfDay >= closingStart && secOfDay < closeAt) {
    phase = "closing";
    secondsUntilNextPhase = closeAt - secOfDay;
  } else {
    phase = "closed";
    secondsUntilNextPhase = countdownStart - secOfDay;
  }

  return {
    timezone: TIMEZONE,
    serverNow: now.toISOString(),
    phase,
    canMatch,
    secondsUntilNextPhase,
    categories: NIGHTOWL_CATEGORIES,
  };
};