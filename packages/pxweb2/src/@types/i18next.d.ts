import Resources from './resources';
import { defaultNS } from '../i18n/config';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: typeof defaultNS;
    resources: Resources;
    returnEmptyString: true;
  }
}
