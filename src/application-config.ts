import { defineApplication } from 'twenty-sdk/define';

import {
  APP_DESCRIPTION,
  APP_DISPLAY_NAME,
  APPLICATION_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';

// No aboutDescription: the marketplace shows the README from npm.
export default defineApplication({
  universalIdentifier: APPLICATION_UNIVERSAL_IDENTIFIER,
  displayName: APP_DISPLAY_NAME,
  description: APP_DESCRIPTION,
  author: 'Datacircle',
  category: 'Data',
  logo: 'public/logo.png',
  websiteUrl: 'https://datacircle.dev',
  termsUrl: 'https://datacircle.dev/terms',
  emailSupport: 'wayne@datacircle.dev',
  issueReportUrl: 'https://github.com/waynehamadi/twenty-app-datacircle/issues',
});
