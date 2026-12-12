export const isValidPageSize = (size: number) =>
  Number.isSafeInteger(size) && size > 0;

export function getPageBounds(
  total: number,
  pageSize: number,
  current: number,
) {
  if (!Number.isSafeInteger(total) || total < 0)
    throw new RangeError(
      'Pagination total must be a non-negative safe integer',
    );
  if (!Number.isSafeInteger(current))
    throw new RangeError('Pagination current page must be a safe integer');
  if (!isValidPageSize(pageSize))
    throw new RangeError('Pagination pageSize must be a positive integer');

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return {
    totalPages,
    boundedCurrent: Math.min(Math.max(1, current), totalPages),
  };
}
