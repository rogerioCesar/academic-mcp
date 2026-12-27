// A one-sided PATCH is checked against the stored dates by the service.
export function validDateRange({
  startDate,
  endDate,
}: {
  startDate?: string;
  endDate?: string;
}) {
  return (
    startDate === undefined ||
    endDate === undefined ||
    Date.parse(endDate) > Date.parse(startDate)
  );
}

export const rangeError = {
  message: 'endDate must be after startDate',
  path: ['endDate'],
};
