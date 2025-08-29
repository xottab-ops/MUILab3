// Требуем явный протокол http/https для строгой валидации токенов ссылок
export const URL_REGEX = /^(https?:\/\/)([a-z0-9-]+\.)+[a-z]{2,}(?::\d{2,5})?(\/[\w\-.~%!$&'()*+,;=:@/?#]*)?$/i;

export const TABLE_MAX_WIDTH = "90%" as const;

export const COLUMN_WIDTHS = {
    index: 64,
    teamName: 240,
    rov: 240,
    release: 240,
    task: 240,
    actions: 120,
} as const;

export const FIELD_LABELS = {
    teamName: "Название команды",
    rov: "РоВ",
    release: "Релиз",
    task: "Задача",
} as const;

export const TOAST_CONTAINER_RIGHT_PX = 16;
export const TOAST_CONTAINER_BOTTOM_PX = 16;
export const TOAST_CONTAINER_GAP_PX = 8;
export const TOAST_WIDTH_PX = 420;
export const TOAST_AUTOHIDE_MS = 5000;

export const INPUT_MIN_ROWS = 1;
export const INPUT_MAX_ROWS = 8;


