import { t } from './i18n/lang';
/** Version shown in the footer. Changes only when Olesia says so. */
export const VERSION_LABEL = t('бета 1.4.3');
/**
 * The version as a number, for what depends on it (the thanks from 1.3.0,
 * FIXES-1.3 item 18). Always the same as `version` in package.json: a test
 * checks it, so a release changes both.
 */
export const APP_VERSION = '1.4.3';
