// Detect explicit URLs and bare domains (example.com, example.com/path).
const URL_PATTERN = /(?:https?:\/\/|www\.)\S+|(?:^|\s)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?::\d{2,5})?(?:\/[^\s]*)?/i;
export const containsExternalLink = (value) => URL_PATTERN.test(String(value || ""));
