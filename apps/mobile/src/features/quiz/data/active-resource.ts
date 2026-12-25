/**
 * The installed quiz packs, as a subquery: Dorar's bank (ADR 0140) and «تحدي الإيمان» (ADR 0155). Each is its own resource,
 * so either can be withdrawn alone; every read joins what is installed. Question keys are unique across them.
 */
export const INSTALLED_QUIZZES = `(SELECT resource_id FROM installed_resources WHERE "group" = 'quiz')`;
