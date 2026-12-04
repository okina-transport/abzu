export const FULL_DAY = "Journée";
export const HALF_DAY = "Demi journée";

const DAY_VALUES = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
];

/**
 * Normalise un jour renvoyé par Tiamat ("Monday" ou "MONDAY") vers la clé utilisée dans models/days.js ("Monday").
 */
export const normalizeDayOfWeek = (dayOfWeek) => {
    if (!dayOfWeek) {
        return null;
    }
    const lower = String(dayOfWeek).toLowerCase();
    return DAY_VALUES.find((day) => day.toLowerCase() === lower) || null;
};

/**
 * Convertit une heure Tiamat ("HH:mm", "HH:mm:ss" ou "HH:mm:ss.SSS") en Date du jour courant.
 */
export const parseLocalTime = (time) => {
    if (!time) {
        return null;
    }
    if (time instanceof Date) {
        return time;
    }
    const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(time));
    if (!match) {
        const date = new Date(time);
        return isNaN(date.getTime()) ? null : date;
    }
    const date = new Date();
    date.setHours(Number(match[1]), Number(match[2]), Number(match[3] || 0), 0);
    return date;
};

const pad = (value) => String(value).padStart(2, "0");

/**
 * Formate une heure (Date ou chaîne) en "HH:mm:ss" pour Tiamat.
 */
export const formatLocalTime = (time) => {
    const date = parseLocalTime(time);
    if (!date) {
        return null;
    }
    return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

const sortByStartTime = (timeBands) =>
    [...timeBands].sort((a, b) => String(a.startTime || "").localeCompare(String(b.startTime || "")));

/**
 * Convertit les horaires au format de sortie Tiamat ({dayType: [{dayOfWeek, timeBand}]})
 * vers le format utilisé par l'écran ({Monday: {facility, startTime, ...}}), avec des Date.
 * Un objet déjà au format de l'écran est renvoyé tel quel.
 */
export const mapOpeningHoursToClient = (openingHours) => {
    if (!openingHours) {
        return {};
    }
    if (!Array.isArray(openingHours.dayType)) {
        const { __typename, id, ...days } = openingHours;
        return days;
    }

    const mapped = {};
    openingHours.dayType.forEach(({ dayOfWeek, timeBand }) => {
        const day = normalizeDayOfWeek(dayOfWeek);
        if (!day || !Array.isArray(timeBand)) {
            return;
        }
        const bands = sortByStartTime(timeBand);
        if (bands.length === 1) {
            mapped[day] = {
                facility: FULL_DAY,
                startTime: parseLocalTime(bands[0].startTime),
                endTime: parseLocalTime(bands[0].endTime),
            };
        } else if (bands.length === 2) {
            mapped[day] = {
                facility: HALF_DAY,
                startTimeAm: parseLocalTime(bands[0].startTime),
                endTimeAm: parseLocalTime(bands[0].endTime),
                startTimePm: parseLocalTime(bands[1].startTime),
                endTimePm: parseLocalTime(bands[1].endTime),
            };
        }
    });
    return mapped;
};

const TIME_FIELDS = ["startTime", "endTime", "startTimeAm", "endTimeAm", "startTimePm", "endTimePm"];

/**
 * Construit l'input GraphQL attendu par Tiamat ({Monday: {facility, startTime: "HH:mm:ss", ...}})
 * quel que soit le format stocké (sortie Tiamat ou format de l'écran).
 */
export const mapOpeningHoursToVariables = (openingHours) => {
    const clientOpeningHours = mapOpeningHoursToClient(openingHours);
    const variables = {};
    Object.keys(clientOpeningHours).forEach((day) => {
        const normalizedDay = normalizeDayOfWeek(day);
        const value = clientOpeningHours[day];
        if (!normalizedDay || !value || !value.facility) {
            return;
        }
        const dayVariables = { facility: value.facility };
        TIME_FIELDS.forEach((field) => {
            if (value[field]) {
                dayVariables[field] = formatLocalTime(value[field]);
            }
        });
        variables[normalizedDay] = dayVariables;
    });
    return variables;
};
