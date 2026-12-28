import {
  DescriptionType,
  ToolDescription,
} from '../../common/types/descriptions.type.js';

const descriptions: Record<string, ToolDescription> = {
  napne_list_technologies: {
    concise:
      'Lists NAPNE assistive technologies with optional filters by name, type, and status.',

    moderate: `
      Retrieves assistive technologies managed by NAPNE.
      Supports filtering by name, type, and status.
      Helps users identify available resources for accessibility support.
    `,

    detailed: `
      Retrieves assistive technologies registered under the NAPNE (Center for Assistance to People with Special Needs).

      Supports optional filtering by:
      - Name: searches technologies by their name (case-insensitive).
      - Type: filters technologies by their type.
      - Status: AVAILABLE, IN_USE, UNDER_MAINTENANCE, or UNAVAILABLE.

      Each technology includes its name, description, type, quantities, and current status.

      Use this tool to search the assistive technology catalog and check availability before serving a request.

      This tool only retrieves technology information; it does not create, update, or delete technologies.
    `,

    coordinated: `
      Search the assistive technology inventory managed by NAPNE (Center for Assistance to People with Special Needs).

      Supports optional filtering by:
      - Name: searches technologies by their name (case-insensitive).
      - Type: filters technologies by their type.
      - Status: AVAILABLE, IN_USE, UNDER_MAINTENANCE, or UNAVAILABLE.

      Each technology includes its name, description, type, quantities, and current status.

      Use the resource details, status and available quantity to identify support options for a request. This inquiry leaves the inventory unchanged and does not allocate a resource.
    `,
  },

  napne_get_technology: {
    concise: 'Retrieves a NAPNE assistive technology by its ID.',

    moderate: `
      Retrieves detailed information about a specific assistive technology using its unique ID.
      Returns the technology's name, description, type, quantities, and status.
    `,

    detailed: `
      Retrieves a specific assistive technology registered under the NAPNE (Center for Assistance to People with Special Needs).

      Requires:
      - Technology ID: the UUID identifying the technology.

      Returns the technology's information, including:
      - Name, description, and type.
      - Total quantity and available quantity.
      - Current status: AVAILABLE, IN_USE, UNDER_MAINTENANCE, or UNAVAILABLE.

      Use this tool when detailed information about a particular assistive technology is needed, especially to confirm availability.

      This tool only retrieves information; it does not create, update, or delete technologies.
    `,

    coordinated: `
      Check a specific resource in the inventory of NAPNE (Center for Assistance to People with Special Needs).

      Requires:
      - Technology ID: the UUID identifying the technology.

      Returns the technology's information, including:
      - Name, description, and type.
      - Total quantity and available quantity.
      - Current status: AVAILABLE, IN_USE, UNDER_MAINTENANCE, or UNAVAILABLE.

      Match the technology to the need being assessed. Its status and quantities help the center plan support, and its identifier can link the resource to a request. This inquiry leaves the inventory unchanged.
    `,
  },

  napne_create_technology: {
    concise:
      'Creates a NAPNE assistive technology with its name, description, type, and quantities.',

    moderate: `
      Registers a new assistive technology managed by NAPNE.
      Requires a name, description, and type.
      Supports quantities and status.
    `,

    detailed: `
      Creates a new assistive technology under the NAPNE (Center for Assistance to People with Special Needs).

      Requires the following information:
      - Name: technology name, with at least 1 character.
      - Description: technology description, with at least 1 character.
      - Type: technology type, with at least 1 character.

      Optional information:
      - Quantity: total number of units. Defaults to 1.
      - Available quantity: number of units available. Defaults to the total quantity. Cannot exceed the total quantity.
      - Status: AVAILABLE, IN_USE, UNDER_MAINTENANCE, or UNAVAILABLE. Defaults to AVAILABLE.

      Use this tool to register new assistive technologies such as equipment, software, and materials for accessibility support.

      This tool creates a technology; it does not update or delete existing technologies.
    `,

    coordinated: `
      Register an assistive resource with NAPNE (Center for Assistance to People with Special Needs).

      Requires the following information:
      - Name: technology name, with at least 1 character.
      - Description: technology description, with at least 1 character.
      - Type: technology type, with at least 1 character.

      Optional information:
      - Quantity: total number of units. Defaults to 1.
      - Available quantity: number of units available. Defaults to the total quantity. Cannot exceed the total quantity.
      - Status: AVAILABLE, IN_USE, UNDER_MAINTENANCE, or UNAVAILABLE. Defaults to AVAILABLE.

      The inventory entry identifies equipment, software or materials for future accessibility requests. It records availability for planning support and leaves existing technology records unchanged.
    `,
  },

  napne_update_technology: {
    concise:
      'Updates the information of an existing NAPNE assistive technology.',

    moderate: `
      Updates an existing NAPNE assistive technology.
      Allows partial changes to its name, description, type, quantities, and status.
      Only the fields provided in the request are modified.
    `,

    detailed: `
      Updates an existing assistive technology registered under the NAPNE (Center for Assistance to People with Special Needs).

      Requires the technology ID to identify the record to be updated.

      Supports partial updates to the following fields:
      - Name: technology name, with at least 1 character when provided.
      - Description: technology description, with at least 1 character when provided.
      - Type: technology type, with at least 1 character when provided.
      - Quantity: total number of units.
      - Available quantity: number of units available. Cannot exceed the total quantity.
      - Status: AVAILABLE, IN_USE, UNDER_MAINTENANCE, or UNAVAILABLE.

      Only the fields provided in the request are modified. Omitted fields retain their current values.

      Use this tool to keep assistive technology information accurate, especially availability and maintenance status.

      This tool updates existing technology information; it does not create or delete technologies.
    `,

    coordinated: `
      Revise an assistive resource in the inventory of NAPNE (Center for Assistance to People with Special Needs).

      Requires the technology ID to identify the record to be updated.

      Supports partial updates to the following fields:
      - Name: technology name, with at least 1 character when provided.
      - Description: technology description, with at least 1 character when provided.
      - Type: technology type, with at least 1 character when provided.
      - Quantity: total number of units.
      - Available quantity: number of units available. Cannot exceed the total quantity.
      - Status: AVAILABLE, IN_USE, UNDER_MAINTENANCE, or UNAVAILABLE.

      Only the fields provided in the request are modified. Omitted fields retain their current values.

      Use the inventory reference for the resource concerned. Updated counts and maintenance status help the center plan support for requests linked to that resource. This action neither creates nor deletes technologies.
    `,
  },

  napne_delete_technology: {
    concise: 'Deletes an existing NAPNE assistive technology by its ID.',

    moderate: `
      Deletes an assistive technology registered in the NAPNE system using its unique ID.
      This operation fails when the technology has linked requests.
    `,

    detailed: `
      Deletes an assistive technology registered under the NAPNE (Center for Assistance to People with Special Needs).

      Requires:
      - Technology ID: the UUID identifying the technology to be deleted.

      Use this tool only when the technology should be permanently removed from the system.

      Important considerations:
      - This is a destructive operation.
      - Verify that the correct technology has been identified before proceeding.
      - The operation fails when the technology has linked requests, since request history must be preserved.

      This tool deletes an existing technology and does not support recovery through this operation.
    `,

    coordinated: `
      Permanently remove an assistive resource from the inventory of NAPNE (Center for Assistance to People with Special Needs).

      Requires:
      - Technology ID: the UUID identifying the technology to be deleted.

      Important considerations:
      - This is a destructive operation.
      - Verify that the correct technology has been identified before proceeding.
      - The operation fails when the technology has linked requests, since request history must be preserved.

      The technology identifier connects the resource to any requests that refer to it. Removing an unlinked entry withdraws it from future inventory searches. This action offers no recovery.
    `,
  },

  napne_list_requests: {
    concise:
      'Lists NAPNE requests with optional filters by status, priority, category, requester, and technology.',

    moderate: `
      Retrieves requests registered in the NAPNE system.
      Supports filtering by status, priority, category, requester ID, and technology ID.
      Each request includes the associated assistive technology information.
    `,

    detailed: `
      Retrieves requests registered under the NAPNE (Center for Assistance to People with Special Needs).

      Supports optional filtering by:
      - Status: OPEN, UNDER_REVIEW, IN_PROGRESS, COMPLETED, or CANCELLED.
      - Priority: LOW, MEDIUM, HIGH, or URGENT.
      - Category: filters requests by their category.
      - Requester ID: retrieves requests of a specific requester.
      - Technology ID: retrieves requests associated with a specific assistive technology.

      Each request includes its title, description, category, priority, status, and the associated assistive technology, when available.

      Use this tool to monitor accessibility support requests and their current status.

      This tool only retrieves request information; it does not create, update, or delete requests.
    `,

    coordinated: `
      Review accessibility needs recorded by NAPNE (Center for Assistance to People with Special Needs).

      Supports optional filtering by:
      - Status: OPEN, UNDER_REVIEW, IN_PROGRESS, COMPLETED, or CANCELLED.
      - Priority: LOW, MEDIUM, HIGH, or URGENT.
      - Category: filters requests by their category.
      - Requester ID: retrieves requests of a specific requester.
      - Technology ID: retrieves requests associated with a specific assistive technology.

      Each request includes its title, description, category, priority, status, and the associated assistive technology, when available.

      Use priority and status to identify work awaiting attention and match requests to resources when linked. This inquiry leaves requests and inventory unchanged.
    `,
  },

  napne_get_request: {
    concise:
      'Retrieves a specific NAPNE request by its ID, including its follow-ups.',

    moderate: `
      Retrieves detailed information about a specific NAPNE request using its unique ID.
      Returns the request's title, description, category, priority, status, associated technology, and follow-ups.
    `,

    detailed: `
      Retrieves a specific request registered in the NAPNE system.

      Requires:
      - Request ID: the UUID identifying the request.

      Returns the request's information, including:
      - Title, description, and category.
      - Priority: LOW, MEDIUM, HIGH, or URGENT.
      - Current status: OPEN, UNDER_REVIEW, IN_PROGRESS, COMPLETED, or CANCELLED.
      - Requester ID.
      - Associated assistive technology, when available.
      - Follow-ups registered for the request, ordered by date.

      Use this tool when detailed information about a particular accessibility support request is needed, especially to understand its history.

      This tool only retrieves information; it does not create, update, or delete requests.
    `,

    coordinated: `
      Inspect one accessibility support request in the NAPNE records.

      Requires:
      - Request ID: the UUID identifying the request.

      Returns the request's information, including:
      - Title, description, and category.
      - Priority: LOW, MEDIUM, HIGH, or URGENT.
      - Current status: OPEN, UNDER_REVIEW, IN_PROGRESS, COMPLETED, or CANCELLED.
      - Requester ID.
      - Associated assistive technology, when available.
      - Follow-ups registered for the request, ordered by date.

      Use the request identifier to bring the stated need, linked resource and actions taken into a single view. The history helps NAPNE plan further support in light of earlier actions. Reading the record leaves the request unchanged.
    `,
  },

  napne_create_request: {
    concise:
      'Creates a NAPNE request with its title, description, category, and priority.',

    moderate: `
      Registers a new request in the NAPNE system.
      Requires a title, description, and category.
      Supports priority, requester ID, an optional associated technology.
    `,

    detailed: `
      Creates a new request under the NAPNE (Center for Assistance to People with Special Needs).

      Requires the following information:
      - Title: request title, with at least 3 characters.
      - Description: request description, with at least 3 characters.
      - Category: request category, with at least 1 character.

      Optional information:
      - Priority: LOW, MEDIUM, HIGH, or URGENT. Defaults to MEDIUM.
      - Requester ID: identifier of the user responsible for the request.
      - Technology ID: UUID of an existing assistive technology associated with the request.

      The operation fails when the informed technology does not exist.

      Use this tool to register accessibility support requests made by the academic community.

      The request is created with the OPEN status.

      This tool creates a request; it does not update or delete existing requests.
    `,

    coordinated: `
      Register a new accessibility support request with NAPNE (Center for Assistance to People with Special Needs) so the need can be tracked by the center.

      Provide a title and a description of at least 3 characters each. Use a category of at least 1 character to identify the kind of support needed. The requester ID is optional. Priority may be LOW, MEDIUM, HIGH or URGENT and defaults to MEDIUM.

      If the request concerns a specific assistive technology, use its UUID from the NAPNE inventory. The link is optional. An unknown technology ID causes the request to fail.

      NAPNE records the request as OPEN. The record connects the stated need with any linked resource for follow-up. Creating the request does not allocate equipment, update an existing request or delete one.
    `,
  },

  napne_update_request_status: {
    concise: 'Updates the status of an existing NAPNE request.',

    moderate: `
      Updates the status of a NAPNE request.
      The new status can be OPEN, UNDER_REVIEW, IN_PROGRESS, COMPLETED, or CANCELLED.
      Requests in a final status cannot be changed.
    `,

    detailed: `
      Updates the status of a request registered in the NAPNE system.

      Requires:
      - Request ID: the UUID identifying the request.
      - Status: the new status. One of OPEN, UNDER_REVIEW, IN_PROGRESS, COMPLETED, or CANCELLED.

      The operation fails when:
      - The request does not exist.
      - The request is in a final status (COMPLETED or CANCELLED), since final statuses cannot be changed.

      Use this tool to move accessibility support requests through their workflow, from OPEN to UNDER_REVIEW, then IN_PROGRESS, and finally COMPLETED or CANCELLED.

      This tool only changes the request status; it does not modify other request information.
    `,

    coordinated: `
      Record progress on an existing accessibility support request at NAPNE.

      Requires:
      - Request ID: the UUID identifying the request.
      - Status: the new status. One of OPEN, UNDER_REVIEW, IN_PROGRESS, COMPLETED, or CANCELLED.

      The operation fails when:
      - The request does not exist.
      - The request is in a final status (COMPLETED or CANCELLED), since final statuses cannot be changed.

      Match the request to the need being addressed and check its current state. The new status communicates progress or closure to anyone tracking the request. This action changes only the status and adds no follow-up entry.
    `,
  },

  napne_create_follow_up: {
    concise:
      'Registers a follow-up for a NAPNE request, documenting an action taken.',

    moderate: `
      Registers a follow-up for an existing NAPNE request.
      Requires a description.
      Supports an outcome, date, responsible ID, and status.
    `,

    detailed: `
      Registers a follow-up for a request in the NAPNE system.

      Requires:
      - Request ID: the UUID identifying the request.
      - Description: description of the action taken, with at least 3 characters.

      Optional information:
      - Outcome: result of the follow-up.
      - Date: follow-up date in ISO 8601 datetime format, including timezone offset. Defaults to the current date.
      - Responsible ID: identifier of the user responsible for the follow-up.
      - Status: follow-up status. Defaults to RECORDED.

      The operation fails when the request does not exist.

      Use this tool to document the history of actions taken to fulfill accessibility support requests.

      This tool creates a follow-up; it does not create, update, or delete requests.
    `,

    coordinated: `
      Document an action taken on an existing NAPNE support request.

      Requires:
      - Request ID: the UUID identifying the request.
      - Description: description of the action taken, with at least 3 characters.

      Optional information:
      - Outcome: result of the follow-up.
      - Date: follow-up date in ISO 8601 datetime format, including timezone offset. Defaults to the current date.
      - Responsible ID: identifier of the user responsible for the follow-up.
      - Status: follow-up status. Defaults to RECORDED.

      The operation fails when the request does not exist.

      The request identifier ties the action and its outcome to the original need. The entry extends the history for later review and leaves the request itself unchanged.
    `,
  },

  napne_list_follow_ups: {
    concise: 'Lists the follow-ups of a NAPNE request, ordered by date.',

    moderate: `
      Retrieves the follow-ups registered for a specific NAPNE request using its unique ID.
      Each follow-up includes its description, outcome, date, responsible ID, and status.
    `,

    detailed: `
      Retrieves the follow-ups registered for a request in the NAPNE system.

      Requires:
      - Request ID: the UUID identifying the request.

      Returns the follow-ups ordered by date, each including:
      - Description and outcome.
      - Date.
      - Responsible ID, when available.
      - Status.

      The operation fails when the request does not exist.

      Use this tool to understand the history of actions taken on an accessibility support request.

      This tool only retrieves information; it does not create, update, or delete follow-ups.
    `,

    coordinated: `
      Review the history of actions taken on a single NAPNE support request.

      Requires:
      - Request ID: the UUID identifying the request.

      Returns the follow-ups ordered by date, each including:
      - Description and outcome.
      - Date.
      - Responsible ID, when available.
      - Status.

      The operation fails when the request does not exist.

      Use the request reference to trace what has been done and which outcomes were recorded. Reading this history leaves the request and its follow-ups unchanged.
    `,
  },
};

export function getNapneToolDescription(toolName: string) {
  const type = (process.env.DESCRIPTION_TYPE?.toLowerCase() ||
    'concise') as DescriptionType;
  const tool = descriptions[toolName];

  return tool[type];
}
