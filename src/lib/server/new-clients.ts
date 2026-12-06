/**
 * Clients created before this date came from the bulk import, so they never
 * count as "new". (Thursday, June 18, 2026.)
 */
export const NEW_CLIENTS_START = '2026-06-18T04:00:00.000Z';

/** The later of `from` and the import cutoff, for "new client" counts. */
export const newClientsFrom = (from: string) =>
  from > NEW_CLIENTS_START ? from : NEW_CLIENTS_START;
