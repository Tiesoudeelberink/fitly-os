/**
 * The path of a record's detail page, from the page's route and the record's id.
 *
 * A list that opens a drawer has no such page, and a link to one with `params` is typed against the routes
 * the app has: an app whose only param route is a `$carId` rejects `recordId`, and the list fails its type
 * check. A path made as a plain string is typed against none of them.
 */
export function detailHref(route: string, id: string): string {
  return `${route}/${id}`
}
