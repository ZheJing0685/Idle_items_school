export const privacyKey = (id?: number) => 'campus-hide-preview-' + id;
export function readPrivacy(id?: number) {
  try {
    return localStorage.getItem(privacyKey(id)) === 'true';
  } catch {
    return true;
  }
}
