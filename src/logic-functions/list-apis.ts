import { defineLogicFunction } from 'twenty-sdk/define';
import { jsonSchemaToInputSchema } from 'twenty-sdk/logic-function';

import { LIST_APIS_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { LIST_APIS, listApis } from 'src/datacircle/tools';

export default defineLogicFunction({
  universalIdentifier: LIST_APIS_UNIVERSAL_IDENTIFIER,
  name: 'datacircle-list-apis',
  description: LIST_APIS.description,
  timeoutSeconds: 30,
  handler: listApis,
  toolTriggerSettings: { inputSchema: LIST_APIS.input },
  workflowActionTriggerSettings: {
    label: 'Datacircle: list the APIs',
    icon: 'IconList',
    inputSchema: jsonSchemaToInputSchema(LIST_APIS.input),
    outputSchema: jsonSchemaToInputSchema(LIST_APIS.output),
  },
});
