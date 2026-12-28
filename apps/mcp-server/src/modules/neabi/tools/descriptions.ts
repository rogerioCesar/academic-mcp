import {
  DescriptionType,
  ToolDescription,
} from '../../common/types/descriptions.type.js';

const descriptions: Record<string, ToolDescription> = {
  neabi_list_projects: {
    concise:
      'Lists NEABI projects with optional filters by title, type, and status.',

    moderate: `
      Retrieves projects managed by NEABI.
      Supports filtering by title, project type, and status, helping users identify ongoing, planned, completed, suspended, or cancelled research, extension, and teaching projects.
    `,

    detailed: `
      Retrieves projects registered under the NEABI (Center for Afro-Brazilian and Indigenous Studies).

      Supports filtering by:
      - Title: searches projects by their title.
      - Project type: RESEARCH, EXTENSION, TEACH, or INTEGRATED.
      - Project status: PLANNING, IN_PROGRESS, COMPLETED, SUSPENDED, or CANCELLED.

      Use this tool to identify projects, understand their current status, and support coordination across institutional activities related to ethnic-racial relations, Afro-Brazilian history and culture, and Indigenous peoples.

      This tool only retrieves project information; it does not create or modify projects
    `,

    coordinated: `
      Find projects managed by NEABI (Center for Afro-Brazilian and Indigenous Studies).

      Supports filtering by:
      - Title: searches projects by their title.
      - Project type: RESEARCH, EXTENSION, TEACH, or INTEGRATED.
      - Project status: PLANNING, IN_PROGRESS, COMPLETED, SUSPENDED, or CANCELLED.

      The results identify initiatives related to ethnic-racial relations, Afro-Brazilian history and culture, and Indigenous peoples. Use type and status to distinguish projects and identify the relevant initiative when coordinating related activities. This search leaves project records unchanged.
    `,
  },

  neabi_get_project: {
    concise:
      'Retrieves a NEABI project by its ID, including its associated events.',

    moderate: `
      Retrieves detailed information about a specific NEABI project using its unique ID.
      Returns project metadata, including its title, description, type, status, dates, and associated events.
    `,

    detailed: `
      Retrieves a specific project registered under the NEABI (Center for Afro-Brazilian and Indigenous Studies).

      Requires:
      - Project ID: the UUID identifying the project.

      Returns the project's information, including:
      - Title and description.
      - Project type: RESEARCH, EXTENSION, TEACH, or INTEGRATED.
      - Current status: PLANNING, IN_PROGRESS, COMPLETED, SUSPENDED, or CANCELLED.
      - Start and end dates.
      - Associated events.

      Use this tool when detailed information about a particular project is needed, especially to understand its activities and relationship with institutional events.

      This tool only retrieves information; it does not create, update, or delete projects.
    `,

    coordinated: `
      Review a project managed by NEABI (Center for Afro-Brazilian and Indigenous Studies) together with its events.

      Requires:
      - Project ID: the UUID identifying the project.

      Returns the project's information, including:
      - Title and description.
      - Project type: RESEARCH, EXTENSION, TEACH, or INTEGRATED.
      - Current status: PLANNING, IN_PROGRESS, COMPLETED, SUSPENDED, or CANCELLED.
      - Start and end dates.
      - Associated events.

      The project identifier brings its execution period and related events together. Use this view to place an activity in the context of the initiative and see which events are already linked. The inquiry leaves projects and events unchanged.
    `,
  },

  neabi_create_project: {
    concise:
      'Creates a NEABI project with its title, description, type, and execution dates.',

    moderate: `
      Registers a new project managed by NEABI.
      Requires a title, description, project type, start date, and end date.
      Supports research, extension, teaching, and integrated projects.
    `,

    detailed: `
      Creates a new project under the NEABI (Center for Afro-Brazilian and Indigenous Studies).

      Requires the following information:
      - Title: project title, with at least 3 characters.
      - Description: project description, with at least 3 characters.
      - Project type: RESEARCH, EXTENSION, TEACH, or INTEGRATED.
      - Start date: project execution start date in YYYY-MM-DD format.
      - End date: project execution end date in YYYY-MM-DD format.

      Use this tool to register institutional projects involving teaching, research, extension, or integrated activities related to NEABI's objectives.

      The optional status can be PLANNING, IN_PROGRESS, COMPLETED, SUSPENDED or CANCELLED. It defaults to PLANNING.

      This tool creates a project; it does not update or delete existing projects.
    `,

    coordinated: `
      Register an institutional project with NEABI (Center for Afro-Brazilian and Indigenous Studies).

      Requires the following information:
      - Title: project title, with at least 3 characters.
      - Description: project description, with at least 3 characters.
      - Project type: RESEARCH, EXTENSION, TEACH, or INTEGRATED.
      - Start date: project execution start date in YYYY-MM-DD format.
      - End date: project execution end date in YYYY-MM-DD format.

      Describe the initiative and its execution period so related activities can refer to the same project. Its identifier can link events to this initiative. The optional status can be PLANNING, IN_PROGRESS, COMPLETED, SUSPENDED or CANCELLED. It defaults to PLANNING. Registration creates a project and leaves existing projects unchanged.
    `,
  },

  neabi_update_project: {
    concise: 'Updates the information of an existing NEABI project.',

    moderate: `
      Updates an existing NEABI project.
      Allows partial changes to its title, description, type, status, start date, and end date.
      Only the fields provided in the request are modified.
    `,

    detailed: `
      Updates an existing project registered under the NEABI (Center for Afro-Brazilian and Indigenous Studies).

      Requires the project ID to identify the record to be updated.

      Supports partial updates to the following fields:
      - Title: project title, with at least 3 characters when provided.
      - Description: project description, with at least 3 characters when provided.
      - Project type: RESEARCH, EXTENSION, TEACH, or INTEGRATED.
      - Project status: PLANNING, IN_PROGRESS, COMPLETED, SUSPENDED, or CANCELLED.
      - Start date: project execution start date in YYYY-MM-DD format.
      - End date: project execution end date in YYYY-MM-DD format.

      Only the fields provided in the request are modified. Omitted fields retain their current values.

      Use this tool to keep project information accurate as institutional activities evolve.

      This tool updates existing project information; it does not create or delete projects.
    `,

    coordinated: `
      Revise a project managed by NEABI (Center for Afro-Brazilian and Indigenous Studies).

      Requires the project ID to identify the record to be updated.

      Supports partial updates to the following fields:
      - Title: project title, with at least 3 characters when provided.
      - Description: project description, with at least 3 characters when provided.
      - Project type: RESEARCH, EXTENSION, TEACH, or INTEGRATED.
      - Project status: PLANNING, IN_PROGRESS, COMPLETED, SUSPENDED, or CANCELLED.
      - Start date: project execution start date in YYYY-MM-DD format.
      - End date: project execution end date in YYYY-MM-DD format.

      Only the fields provided in the request are modified. Omitted fields retain their current values.

      The project identifier keeps the revised information tied to the same initiative. Its updated period guides planning for related activities. This operation neither creates nor deletes a project.
    `,
  },

  neabi_delete_project: {
    concise: 'Deletes an existing NEABI project by its ID.',

    moderate: `
      Deletes a project registered in the NEABI system using its unique ID.
      This operation removes the project and may affect information associated with it.
    `,

    detailed: `
      Deletes a project registered under the NEABI (Center for Afro-Brazilian and Indigenous Studies).

      Requires:
      - Project ID: the UUID identifying the project to be deleted.

      Use this tool only when the project should be permanently removed from the system.

      Important considerations:
      - This is a destructive operation.
      - Verify that the correct project has been identified before proceeding.
      - Associated events keep their own records but lose their project reference.
      - Do not use this tool when the intention is merely to mark a project as completed, suspended, or cancelled. Use an appropriate update operation instead.

      This tool deletes an existing project and does not support recovery through this operation.
    `,

    coordinated: `
      Permanently remove a project managed by NEABI (Center for Afro-Brazilian and Indigenous Studies).

      Requires:
      - Project ID: the UUID identifying the project to be deleted.

      Use the project title, type and execution period to distinguish it from similar initiatives. Consider any events linked to this project before removing its record. Deletion removes the project from the initiatives available for planning. Associated events keep their own records but lose their project reference.

      If the initiative has finished, is suspended or has been cancelled, a status update preserves the project and its links. Choose deletion only when the project record itself should be removed. This destructive operation offers no recovery.
    `,
  },

  neabi_list_events: {
    concise:
      'Lists NEABI events with optional filters by title, location, status, and associated project.',

    moderate: `
      Retrieves events registered in the NEABI system.
      Supports filtering by title, location, event status, and associated project ID.
      Helps users identify planned, ongoing, completed, or cancelled institutional events.
    `,

    detailed: `
      Retrieves events organized or managed by NEABI (Center for Afro-Brazilian and Indigenous Studies).

      Supports optional filtering by:
      - Title: searches events by their title.
      - Location: filters events by their location.
      - Event status: PLANNED, IN_PROGRESS, PENDING, COMPLETED, or CANCELLED.
      - Project ID: retrieves events associated with a specific NEABI project.

      Use this tool to identify institutional events, monitor their execution status, and understand their relationship with NEABI projects.

      Events may be associated with research, extension, teaching, or integrated projects.

      This tool only retrieves event information; it does not create, update, or delete events.
    `,

    coordinated: `
      Search the schedule of NEABI (Center for Afro-Brazilian and Indigenous Studies) for institutional events.

      Supports optional filtering by:
      - Title: searches events by their title.
      - Location: filters events by their location.
      - Event status: PLANNED, IN_PROGRESS, PENDING, COMPLETED, or CANCELLED.
      - Project ID: retrieves events associated with a specific NEABI project.

      Use the location and status to identify activities relevant to a plan. When coordinating events within a research, extension, teaching or integrated project, the project identifier narrows the agenda to that initiative. Reading the schedule leaves event records unchanged.
    `,
  },

  neabi_get_event: {
    concise: 'Retrieves a specific NEABI event by its ID.',

    moderate: `
      Retrieves detailed information about a specific NEABI event using its unique ID.
      Returns event information, including its title, description, location, status, dates, and associated project.
    `,

    detailed: `
      Retrieves a specific event registered in the NEABI system.

      Requires:
      - Event ID: the UUID identifying the event.

      Returns event information, including:
      - Title and description.
      - Location.
      - Current status: PLANNED, IN_PROGRESS, PENDING, COMPLETED, or CANCELLED.
      - Start and end dates.
      - Associated project ID, when available.

      Use this tool when detailed information about a particular event is needed, especially to understand its schedule, execution status, or relationship with an institutional project.

      This tool only retrieves event information; it does not create, update, or delete events.
    `,

    coordinated: `
      Inspect an event in the NEABI schedule using its event identifier.

      Requires:
      - Event ID: the UUID identifying the event.

      Returns event information, including:
      - Title and description.
      - Location.
      - Current status: PLANNED, IN_PROGRESS, PENDING, COMPLETED, or CANCELLED.
      - Start and end dates.
      - Associated project ID, when available.

      Use the location and times as a common reference for planning related activities. The status shows the stage of the event and the project identifier, when present, links it to the wider initiative. This inquiry leaves the event unchanged.
    `,
  },

  neabi_create_event: {
    concise:
      'Creates a NEABI event with its title, description, location, and schedule.',

    moderate: `
      Registers a new event in the NEABI system.
      Requires a title, description, location, start date, and end date.
      An event can optionally be associated with an existing NEABI project.
    `,

    detailed: `
      Creates a new event organized or managed by NEABI (Center for Afro-Brazilian and Indigenous Studies).

      Requires the following information:
      - Title: event title, with at least 3 characters.
      - Description: event description, with at least 3 characters.
      - Location: event location, with at least 3 characters.
      - Start date: event start date in ISO 8601 datetime format, including timezone offset.
      - End date: event end date in ISO 8601 datetime format, including timezone offset.

      Optional information:
      - Project ID: UUID of an existing NEABI project associated with the event.
      - Status: PLANNED, IN_PROGRESS, PENDING, COMPLETED, or CANCELLED. Defaults to PLANNED when omitted.

      Use this tool to register institutional events such as meetings, lectures, workshops, cultural activities, and other initiatives related to NEABI's objectives.

      When an event is part of a research, extension, teaching, or integrated project, associate it with the corresponding project whenever applicable.

      This tool creates a new event; it does not update or delete existing events.
    `,

    coordinated: `
      Register a new institutional event organized or managed by NEABI (Center for Afro-Brazilian and Indigenous Studies). The event record gives people planning related activities a common reference for the schedule and location of a meeting, lecture, workshop or cultural activity.

      Provide a title, description and location, each at least 3 characters long. Give both the start and end as ISO 8601 datetimes with a timezone offset so the schedule identifies the same instants for everyone using the record.

      An event can stand alone. If it belongs to a research, extension, teaching or integrated project, use the UUID of that existing NEABI project to link the event to the corresponding initiative.

      The optional status describes the event's stage. Use PLANNED, IN_PROGRESS, PENDING, COMPLETED or CANCELLED. If omitted, the status defaults to PLANNED.

      This operation creates the event record. It does not change the associated project, update an existing event or delete one.
    `,
  },

  neabi_update_event: {
    concise: 'Updates the information of an existing NEABI event.',

    moderate: `
      Updates an existing NEABI event.
      Allows partial changes to its title, description, location, status, schedule, and associated project.
      Only the fields provided in the request are modified.
    `,

    detailed: `
      Updates an existing event registered in the NEABI system.

      Requires:
      - Event ID: the UUID identifying the event to update.

      Supports partial updates to:
      - Project ID: UUID of the associated NEABI project. Can be changed to associate the event with another project.
      - Title: event title, with at least 3 characters when provided.
      - Description: event description, with at least 3 characters when provided.
      - Location: event location, with at least 3 characters when provided.
      - Status: PLANNED, IN_PROGRESS, PENDING, COMPLETED, or CANCELLED.
      - Start date: event start date in ISO 8601 datetime format, including timezone offset.
      - End date: event end date in ISO 8601 datetime format, including timezone offset.

      Only the fields provided in the request are modified. Omitted fields retain their current values.

      Use this tool to keep event information accurate as institutional activities evolve.

      This tool updates existing event information; it does not create or delete events.
    `,

    coordinated: `
      Revise a registered event in the NEABI schedule.

      Requires:
      - Event ID: the UUID identifying the event to update.

      Supports partial updates to:
      - Project ID: UUID of the associated NEABI project. Can be changed to associate the event with another project.
      - Title: event title, with at least 3 characters when provided.
      - Description: event description, with at least 3 characters when provided.
      - Location: event location, with at least 3 characters when provided.
      - Status: PLANNED, IN_PROGRESS, PENDING, COMPLETED, or CANCELLED.
      - Start date: event start date in ISO 8601 datetime format, including timezone offset.
      - End date: event end date in ISO 8601 datetime format, including timezone offset.

      Only the fields provided in the request are modified. Omitted fields retain their current values.

      The event identifier keeps the revised agenda tied to the same activity. A project link places it within the corresponding initiative. This action neither creates nor deletes events.
    `,
  },

  neabi_delete_event: {
    concise: 'Deletes an existing NEABI event by its ID.',

    moderate: `
      Deletes an event registered in the NEABI system using its unique ID.
      This is a destructive operation that permanently removes the event.
    `,

    detailed: `
      Deletes an event registered in the NEABI system.

      Requires:
      - Event ID: the UUID identifying the event to be deleted.

      Use this tool only when an event should be permanently removed from the system.

      Important considerations:
      - This is a destructive operation.
      - Verify that the correct event has been identified before proceeding.
      - Check whether the event is associated with a project and whether its deletion affects any related records, according to the API's deletion rules.
      - Do not use this tool when the intention is merely to indicate that an event has finished or been cancelled. Use the update operation to change its status instead.

      This tool deletes an existing event and does not support recovery through this operation.
    `,

    coordinated: `
      Permanently remove an event from the NEABI schedule.

      Requires:
      - Event ID: the UUID identifying the event to be deleted.

      Check the title, time and location against the event identifier to distinguish this activity from other entries in the NEABI schedule. Consider how removing this reference affects those planning related activities. A linked event will no longer appear among the project's activities. The project itself remains in place.

      If the event has ended or been cancelled, a status update retains the record for those consulting the schedule. Choose deletion only when the event record itself should be removed. This destructive operation offers no recovery.
    `,
  },
};

export function getNeabiToolDescription(toolName: string) {
  const type = (process.env.DESCRIPTION_TYPE?.toLowerCase() ||
    'concise') as DescriptionType;
  const tool = descriptions[toolName];

  return tool[type];
}
