import { defineLogicFunction } from 'twenty-sdk/define';
import { jsonSchemaToInputSchema } from 'twenty-sdk/logic-function';

import { GET_PROVIDER_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { GET_PROVIDER, getProvider } from 'src/datacircle/tools';

export default defineLogicFunction({
  universalIdentifier: GET_PROVIDER_UNIVERSAL_IDENTIFIER,
  name: 'datacircle-get-provider',
  description: GET_PROVIDER.description,
  timeoutSeconds: 30,
  handler: getProvider,
  toolTriggerSettings: { inputSchema: GET_PROVIDER.input },
  workflowActionTriggerSettings: {
    label: 'Datacircle: one provider on every API',
    icon: 'IconBuildingStore',
    inputSchema: jsonSchemaToInputSchema(GET_PROVIDER.input),
    outputSchema: jsonSchemaToInputSchema(GET_PROVIDER.output),
  },
});
