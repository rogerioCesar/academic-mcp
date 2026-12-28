import {
  DescriptionType,
  ToolDescription,
} from '../../common/types/descriptions.type.js';

const descriptions: Record<string, ToolDescription> = {
  library_list_materials: {
    concise:
      'Lists library materials with optional filters by title, category, type, and accessible format.',

    moderate: `
      Retrieves materials registered in the institutional library.
      Supports filtering by title, category, type, and accessible format.
      Helps users find bibliographic and academic materials available for loan.
    `,

    detailed: `
      Retrieves materials registered in the institutional library system.

      Supports optional filtering by:
      - Title: searches materials by their title (case-insensitive).
      - Category: filters materials by their category.
      - Type: filters materials by their type.
      - Accessible format: filters materials available in an accessible format.

      Each material includes its title, author, category, description, total quantity, and available quantity.

      Use this tool to search the library catalog and check material availability before creating loans.

      This tool only retrieves material information; it does not create, update, or delete materials.
    `,

    coordinated: `
      Search the library catalog to identify materials that meet a reader's needs.

      Supports optional filtering by:
      - Title: searches materials by their title (case-insensitive).
      - Category: filters materials by their category.
      - Type: filters materials by their type.
      - Accessible format: filters materials available in an accessible format.

      Each material includes its title, author, category, description, total quantity, and available quantity.

      Use the matching record to check how many copies are available before arranging a loan. This search leaves the catalog and stock unchanged.
    `,
  },

  library_get_material: {
    concise: 'Retrieves a library material by its ID.',

    moderate: `
      Retrieves detailed information about a specific library material using its unique ID.
      Returns the material's title, author, category, description, and quantities.
    `,

    detailed: `
      Retrieves a specific material registered in the institutional library system.

      Requires:
      - Material ID: the UUID identifying the material.

      Returns the material's information, including:
      - Title, author, and description.
      - Category and type.
      - Accessible format, when available.
      - Total quantity and available quantity of copies.

      Use this tool when detailed information about a particular material is needed, especially to confirm availability before creating a loan.

      This tool only retrieves information; it does not create, update, or delete materials.
    `,

    coordinated: `
      Check a particular material in the library catalog using the identifier of the selected record.

      Requires:
      - Material ID: the UUID identifying the material.

      Returns the material's information, including:
      - Title, author, and description.
      - Category and type.
      - Accessible format, when available.
      - Total quantity and available quantity of copies.

      Match the title and format to the reader's needs. The available quantity helps determine whether a loan is possible. Reading the record neither reserves a copy nor changes the catalog.
    `,
  },

  library_create_material: {
    concise:
      'Creates a library material with its title, category, and quantities.',

    moderate: `
      Registers a new material in the institutional library.
      Requires a title and category.
      Supports author, type, description, accessible format, and quantities.
    `,

    detailed: `
      Creates a new material in the institutional library system.

      Requires the following information:
      - Title: material title, with at least 1 character.
      - Category: material category, with at least 1 character.

      Optional information:
      - Author: material author.
      - Type: material type.
      - Description: material description.
      - Accessible format: indicates the material is available in an accessible format.
      - Total quantity: total number of copies. Defaults to 1.
      - Available quantity: number of copies available for loan. Defaults to the total quantity.

      Use this tool to register new bibliographic and academic materials in the library catalog.

      This tool creates a material; it does not update or delete existing materials.
    `,

    coordinated: `
      Register a material so the library can track its copies in the catalog.

      Requires the following information:
      - Title: material title, with at least 1 character.
      - Category: material category, with at least 1 character.

      Optional information:
      - Author: material author.
      - Type: material type.
      - Description: material description.
      - Accessible format: indicates the material is available in an accessible format.
      - Total quantity: total number of copies. Defaults to 1.
      - Available quantity: number of copies available for loan. Defaults to the total quantity.

      The entry identifies the resource for future searches and loans. The available quantity cannot exceed the total. Registration leaves existing materials unchanged.
    `,
  },

  library_update_material: {
    concise: 'Updates the information of an existing library material.',

    moderate: `
      Updates an existing library material.
      Allows partial changes to its title, author, category, type, description, accessible format, and total quantity.
      Only the fields provided in the request are modified.
    `,

    detailed: `
      Updates an existing material in the institutional library system.

      Requires the material ID to identify the record to be updated.

      Supports partial updates to the following fields:
      - Title: material title, with at least 1 character when provided.
      - Author: material author.
      - Category: material category, with at least 1 character when provided.
      - Type: material type.
      - Description: material description.
      - Accessible format: indicates the material is available in an accessible format.
      - Total quantity: total number of copies.

      Only the fields provided in the request are modified. Omitted fields retain their current values.
      The available quantity cannot be changed through this operation; it is managed by loan and return operations.

      Use this tool to keep material information accurate as the library catalog evolves.

      This tool updates existing material information; it does not create or delete materials.
    `,

    coordinated: `
      Correct the library's record for a material already in the catalog.

      Requires the material ID to identify the record to be updated.

      Supports partial updates to the following fields:
      - Title: material title, with at least 1 character when provided.
      - Author: material author.
      - Category: material category, with at least 1 character when provided.
      - Type: material type.
      - Description: material description.
      - Accessible format: indicates the material is available in an accessible format.
      - Total quantity: total number of copies.

      Only the fields provided in the request are modified. Omitted fields retain their current values.
      The available quantity cannot be changed through this operation; it is managed by loan and return operations.

      Keep the total at least as large as the current available quantity. The revised record guides future searches and loans. This action neither creates nor deletes materials.
    `,
  },

  library_delete_material: {
    concise: 'Deletes an existing library material by its ID.',

    moderate: `
      Deletes a material registered in the library system using its unique ID.
      This operation fails when the material has loan records.
    `,

    detailed: `
      Deletes a material registered in the institutional library system.

      Requires:
      - Material ID: the UUID identifying the material to be deleted.

      Use this tool only when the material should be permanently removed from the catalog.

      Important considerations:
      - This is a destructive operation.
      - Verify that the correct material has been identified before proceeding.
      - The operation fails when the material has associated loan records, since historical loan information must be preserved.

      This tool deletes an existing material and does not support recovery through this operation.
    `,

    coordinated: `
      Remove a material permanently from the library catalog.

      Requires:
      - Material ID: the UUID identifying the material to be deleted.

      Important considerations:
      - This is a destructive operation.
      - Verify that the correct material has been identified before proceeding.
      - The operation fails when the material has associated loan records, since historical loan information must be preserved.

      Match the material to the intended catalog entry. A loan history ties the entry to circulation records even after copies have been returned. This action offers no recovery.
    `,
  },

  library_list_loans: {
    concise:
      'Lists library loans with optional filters by user, material, and status.',

    moderate: `
      Retrieves loans registered in the institutional library.
      Supports filtering by user ID, material ID, and status.
      Each loan includes the associated material information.
    `,

    detailed: `
      Retrieves loans registered in the institutional library system.

      Supports optional filtering by:
      - User ID: retrieves loans of a specific user.
      - Material ID: retrieves loans of a specific material.
      - Status: ACTIVE, RETURNED, OVERDUE, or CANCELLED.

      Each loan includes its user, dates, status, and the associated material information.

      Use this tool to monitor active, returned, overdue, and cancelled loans.

      This tool only retrieves loan information; it does not create, return, or cancel loans.
    `,

    coordinated: `
      Review the library's circulation records for a user, a material or a particular loan status.

      Supports optional filtering by:
      - User ID: retrieves loans of a specific user.
      - Material ID: retrieves loans of a specific material.
      - Status: ACTIVE, RETURNED, OVERDUE, or CANCELLED.

      Each loan includes its user, dates, status, and the associated material information.

      Use the dates and status to identify outstanding commitments and the relevant loan. This inquiry leaves loans and stock unchanged.
    `,
  },

  library_get_loan: {
    concise: 'Retrieves a specific library loan by its ID.',

    moderate: `
      Retrieves detailed information about a specific library loan using its unique ID.
      Returns the loan's user, dates, status, and associated material information.
    `,

    detailed: `
      Retrieves a specific loan registered in the institutional library system.

      Requires:
      - Loan ID: the UUID identifying the loan.

      Returns the loan's information, including:
      - User ID.
      - Loan date, due date, and return date, when available.
      - Current status: ACTIVE, RETURNED, OVERDUE, or CANCELLED.
      - Associated material information.

      Use this tool when detailed information about a particular loan is needed, especially to understand its due date or return status.

      This tool only retrieves information; it does not create, return, or cancel loans.
    `,

    coordinated: `
      Check a single library loan using the identifier assigned to that borrowing record.

      Requires:
      - Loan ID: the UUID identifying the loan.

      Returns the loan's information, including:
      - User ID.
      - Loan date, due date, and return date, when available.
      - Current status: ACTIVE, RETURNED, OVERDUE, or CANCELLED.
      - Associated material information.

      Use the material and user details to distinguish this loan from other loans of the same title. The dates and status show whether a return is recorded. This inquiry leaves circulation unchanged.
    `,
  },

  library_create_loan: {
    concise:
      'Creates a library loan for a user, reserving a copy of an available material.',

    moderate: `
      Registers a new loan in the institutional library.
      Requires a user ID, material ID, and a future due date.
      Decrements the material's available quantity when a copy is reserved.
    `,

    detailed: `
      Creates a new loan in the institutional library system.

      Requires the following information:
      - User ID: identifier of the user requesting the loan.
      - Material ID: UUID of the material to be borrowed.
      - Due date: loan due date in YYYY-MM-DD format. Must be in the future.

      When the loan is created, the material's available quantity is decremented by one.

      The operation fails when:
      - The material does not exist.
      - There are no available copies of the material.

      Use this tool to register material borrowals by institutional users.

      This tool creates a loan; it does not update or cancel existing loans.
    `,

    coordinated: `
      Register a library loan linking a user to a copy of the selected material.

      Requires the following information:
      - User ID: identifier of the user requesting the loan.
      - Material ID: UUID of the material to be borrowed.
      - Due date: loan due date in YYYY-MM-DD format. Must be in the future.

      When the loan is created, the material's available quantity is decremented by one.

      The operation fails when:
      - The material does not exist.
      - There are no available copies of the material.

      Use the material record to identify the item. The new loan records the user's due date and leaves existing loans unchanged.
    `,
  },

  library_return_loan: {
    concise:
      'Marks a library loan as returned, restoring the material copy to the available quantity.',

    moderate: `
      Registers the return of an active or overdue library loan.
      Sets the loan status to RETURNED, records the return date, and increments the material's available quantity.
    `,

    detailed: `
      Registers the return of a loan in the institutional library system.

      Requires:
      - Loan ID: the UUID identifying the loan to be returned.

      When the return is registered:
      - The loan status is set to RETURNED.
      - The return date is recorded.
      - The material's available quantity is incremented by one.

      The operation fails when:
      - The loan does not exist.
      - The loan is not in the ACTIVE or OVERDUE status, since returned or cancelled loans cannot be returned again.

      Use this tool when a user returns a borrowed material.

      This tool updates an existing loan; it does not create or cancel loans.
    `,

    coordinated: `
      Record the return of a borrowed copy to the library.

      Requires:
      - Loan ID: the UUID identifying the loan to be returned.

      When the return is registered:
      - The loan status is set to RETURNED.
      - The return date is recorded.
      - The material's available quantity is incremented by one.

      The operation fails when:
      - The loan does not exist.
      - The loan is not in the ACTIVE or OVERDUE status, since returned or cancelled loans cannot be returned again.

      Use the loan identifier to match the copy to the borrowing record. The restored copy becomes available for circulation. This action neither opens nor cancels a loan.
    `,
  },

  library_cancel_loan: {
    concise:
      'Cancels an active library loan, restoring the material copy to the available quantity.',

    moderate: `
      Cancels an active library loan.
      Sets the loan status to CANCELLED and increments the material's available quantity.
    `,

    detailed: `
      Cancels a loan in the institutional library system.

      Requires:
      - Loan ID: the UUID identifying the loan to be cancelled.

      When the loan is cancelled:
      - The loan status is set to CANCELLED.
      - The material's available quantity is incremented by one.

      The operation fails when:
      - The loan does not exist.
      - The loan is not in the ACTIVE status, since only active loans can be cancelled.

      Use this tool when a loan was created by mistake or the borrowal did not occur.

      This tool updates an existing loan; it does not create loans or register returns.
    `,

    coordinated: `
      Cancel an active loan in the library's circulation records.

      Requires:
      - Loan ID: the UUID identifying the loan to be cancelled.

      When the loan is cancelled:
      - The loan status is set to CANCELLED.
      - The material's available quantity is incremented by one.

      The operation fails when:
      - The loan does not exist.
      - The loan is not in the ACTIVE status, since only active loans can be cancelled.

      Use the loan record to correct a borrowing made in error or one that never took place. Cancellation releases the copy without registering a return or opening a new loan.
    `,
  },

  library_list_solicitations: {
    concise:
      'Lists library purchase solicitations with optional filters by status, requesting sector, and requester.',

    moderate: `
      Retrieves purchase solicitations registered in the institutional library.
      Supports filtering by status, requesting sector, and requester ID.
      Helps users track open, under review, fulfilled, rejected, or cancelled solicitations.
    `,

    detailed: `
      Retrieves purchase solicitations registered in the institutional library system.

      Supports optional filtering by:
      - Status: OPEN, UNDER_REVIEW, FULFILLED, REJECTED, or CANCELLED.
      - Requesting sector: searches solicitations by their requesting sector (case-insensitive).
      - Requester ID: retrieves solicitations of a specific requester.

      Use this tool to monitor acquisition requests for new materials, understanding their current status and origin.

      This tool only retrieves solicitation information; it does not create, update, or delete solicitations.
    `,

    coordinated: `
      Review purchase requests that institutional sectors have submitted to the library.

      Supports optional filtering by:
      - Status: OPEN, UNDER_REVIEW, FULFILLED, REJECTED, or CANCELLED.
      - Requesting sector: searches solicitations by their requesting sector (case-insensitive).
      - Requester ID: retrieves solicitations of a specific requester.

      The sector identifies the origin of a demand and the status shows its progress. Use the results to locate the relevant acquisition request. The search leaves all requests unchanged.
    `,
  },

  library_get_solicitation: {
    concise: 'Retrieves a specific library purchase solicitation by its ID.',

    moderate: `
      Retrieves detailed information about a specific library solicitation using its unique ID.
      Returns the solicitation's title, description, requesting sector, requester, and status.
    `,

    detailed: `
      Retrieves a specific purchase solicitation registered in the institutional library system.

      Requires:
      - Solicitation ID: the UUID identifying the solicitation.

      Returns the solicitation's information, including:
      - Title and description.
      - Requesting sector.
      - Requester ID, when available.
      - Current status: OPEN, UNDER_REVIEW, FULFILLED, REJECTED, or CANCELLED.

      Use this tool when detailed information about a particular acquisition request is needed.

      This tool only retrieves information; it does not create, update, or delete solicitations.
    `,

    coordinated: `
      Inspect a library purchase solicitation using the reference assigned to the request.

      Requires:
      - Solicitation ID: the UUID identifying the solicitation.

      Returns the solicitation's information, including:
      - Title and description.
      - Requesting sector.
      - Requester ID, when available.
      - Current status: OPEN, UNDER_REVIEW, FULFILLED, REJECTED, or CANCELLED.

      The record connects the material requested with the sector that raised the need. Use its status to report progress to the requester. This inquiry leaves the solicitation unchanged.
    `,
  },

  library_create_solicitation: {
    concise:
      'Creates a library purchase solicitation with its title, description, and requesting sector.',

    moderate: `
      Registers a new purchase solicitation in the institutional library.
      Requires a title, description, and requesting sector.
      A requester ID can be optionally informed.
    `,

    detailed: `
      Creates a new purchase solicitation in the institutional library system.

      Requires the following information:
      - Title: solicitation title, with at least 3 characters.
      - Description: solicitation description, with at least 3 characters.
      - Requesting sector: sector responsible for the solicitation, with at least 1 character.

      Optional information:
      - Requester ID: identifier of the user responsible for the solicitation.

      Use this tool to register acquisition requests for new materials made by institutional sectors.

      The solicitation is created with the OPEN status.

      This tool creates a solicitation; it does not update or delete existing solicitations.
    `,

    coordinated: `
      Register a new purchase solicitation with the institutional library on behalf of the sector requesting materials.

      Give the solicitation a title and a description, each at least 3 characters long. Identify the requesting sector with at least 1 character. This field identifies where the demand originated. The optional requester ID identifies the person making the request.

      The library records the solicitation as OPEN. The sector and the library can refer to the same request to track its progress. This operation creates the request only. It does not purchase materials, update an existing solicitation or delete one.
    `,
  },

  library_update_solicitation: {
    concise: 'Updates the information of an existing library solicitation.',

    moderate: `
      Updates an existing library purchase solicitation.
      Allows partial changes to its title, description, requesting sector, and requester.
      Only the fields provided in the request are modified.
    `,

    detailed: `
      Updates an existing purchase solicitation in the institutional library system.

      Requires the solicitation ID to identify the record to be updated.

      Supports partial updates to the following fields:
      - Title: solicitation title, with at least 3 characters when provided.
      - Description: solicitation description, with at least 3 characters when provided.
      - Requesting sector: sector responsible for the solicitation, with at least 1 character when provided.
      - Requester ID: identifier of the user responsible for the solicitation.

      Only the fields provided in the request are modified. Omitted fields retain their current values.

      Use this tool to keep solicitation information accurate as acquisition requests evolve.

      This tool updates existing solicitation information; it does not create or delete solicitations.
    `,

    coordinated: `
      Correct an existing acquisition request recorded by the library.

      Requires the solicitation ID to identify the record to be updated.

      Supports partial updates to the following fields:
      - Title: solicitation title, with at least 3 characters when provided.
      - Description: solicitation description, with at least 3 characters when provided.
      - Requesting sector: sector responsible for the solicitation, with at least 1 character when provided.

      Only the fields provided in the request are modified. Omitted fields retain their current values.

      Use the original request to identify the demand and its sector of origin. The revised text keeps that demand clear for subsequent review. Status changes are separate. This operation neither creates nor deletes requests.
    `,
  },

  library_update_solicitation_status: {
    concise: 'Updates the status of an existing library purchase solicitation.',

    moderate: `
      Updates the status of a library purchase solicitation.
      The new status can be OPEN, UNDER_REVIEW, FULFILLED, REJECTED, or CANCELLED.
      Solicitations in a final status cannot be changed.
    `,

    detailed: `
      Updates the status of a purchase solicitation in the institutional library system.

      Requires:
      - Solicitation ID: the UUID identifying the solicitation.
      - Status: the new status. One of OPEN, UNDER_REVIEW, FULFILLED, REJECTED, or CANCELLED.

      The operation fails when:
      - The solicitation does not exist.
      - The solicitation is in a final status (FULFILLED, REJECTED, or CANCELLED), since final statuses cannot be changed.

      Use this tool to move acquisition requests through their review workflow, from OPEN to UNDER_REVIEW, and finally to FULFILLED, REJECTED, or CANCELLED.

      This tool only changes the solicitation status; it does not modify other solicitation information.
    `,

    coordinated: `
      Record the current stage of a purchase request in the library's acquisition records.

      Requires:
      - Solicitation ID: the UUID identifying the solicitation.
      - Status: the new status. One of OPEN, UNDER_REVIEW, FULFILLED, REJECTED, or CANCELLED.

      The operation fails when:
      - The solicitation does not exist.
      - The solicitation is in a final status (FULFILLED, REJECTED, or CANCELLED), since final statuses cannot be changed.

      Use the request's current state to determine whether it can still change. The new status communicates progress or the outcome of review to those tracking the demand. The description, origin and requester stay unchanged.
    `,
  },
};

export function getLibraryToolDescription(toolName: string) {
  const type = (process.env.DESCRIPTION_TYPE?.toLowerCase() ||
    'concise') as DescriptionType;
  const tool = descriptions[toolName];

  return tool[type];
}
