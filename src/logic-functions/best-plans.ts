import { defineLogicFunction } from 'twenty-sdk/define';
import { jsonSchemaToInputSchema } from 'twenty-sdk/logic-function';

import { BEST_PLANS_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { BEST_PLANS, bestPlans } from 'src/datacircle/tools';

export default defineLogicFunction({
  universalIdentifier: BEST_PLANS_UNIVERSAL_IDENTIFIER,
  name: 'datacircle-best-plans',
  description: BEST_PLANS.description,
  timeoutSeconds: 30,
  handler: bestPlans,
  toolTriggerSettings: { inputSchema: BEST_PLANS.input },
  workflowActionTriggerSettings: {
    label: 'Datacircle: who is best for an API',
    icon: 'IconTrophy',
    inputSchema: jsonSchemaToInputSchema(BEST_PLANS.input),
    outputSchema: jsonSchemaToInputSchema(BEST_PLANS.output),
  },
});
