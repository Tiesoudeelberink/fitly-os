/** Up to two initials for an avatar, from a name or an email. Pass the email when the name is empty. */
export function initials(name: string): string {
  // An email gives the initials of its name part, so john.doe@acme.com is JD.
  const words = name.includes('@')
    ? name.slice(0, name.indexOf('@')).split(/[._-]+/)
    : name.split(/\s+/)
  return words
    .filter((word) => word !== '')
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('')
    .toUpperCase()
}
