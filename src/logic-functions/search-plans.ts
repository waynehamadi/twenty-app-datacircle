import { defineLogicFunction } from 'twenty-sdk/define';
import { jsonSchemaToInputSchema } from 'twenty-sdk/logic-function';

import { SEARCH_PLANS_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { SEARCH_PLANS, searchPlans } from 'src/datacircle/tools';

export default defineLogicFunction({
  universalIdentifier: SEARCH_PLANS_UNIVERSAL_IDENTIFIER,
  name: 'datacircle-search-plans',
  description: SEARCH_PLANS.description,
  timeoutSeconds: 30,
  handler: searchPlans,
  toolTriggerSettings: { inputSchema: SEARCH_PLANS.input },
  workflowActionTriggerSettings: {
    label: 'Datacircle: search the plans',
    icon: 'IconSearch',
    inputSchema: jsonSchemaToInputSchema(SEARCH_PLANS.input),
    outputSchema: jsonSchemaToInputSchema(SEARCH_PLANS.output),
  },
});
