export type Translations = Record<string, string>;
export declare function setTranslations(dict: Translations): void;
export declare function t(text: string, vars?: Record<string, string | number>): string;
