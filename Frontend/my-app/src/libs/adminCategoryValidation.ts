/**
 * adminCategoryValidation — field-level validation for the admin category form.
 *
 * Follows the same standard as adminProductValidation.ts:
 * - Each validator returns an error message string or `undefined` when valid.
 * - The composite `validateCategoryForm` runs every validator and returns a
 *   partial object of field → message pairs for the form to render per-field
 *   error messages.
 */

const REQUIRED_MESSAGE = 'This field is required.'

const NAME_REGEX = /^[\p{L}\p{N} .'\-&]+$/u
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export interface CategoryFormErrors {
  name?: string
  slug?: string
  description?: string
}

export function validateCategoryName(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return REQUIRED_MESSAGE
  if (trimmed.length < 2) return 'Name must be at least 2 characters.'
  if (trimmed.length > 100) return 'Name must be at most 100 characters.'
  if (!NAME_REGEX.test(trimmed)) return "Name may only contain letters, numbers, spaces, hyphens, apostrophes, and dots."
  return undefined
}

export function validateCategorySlug(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  if (trimmed.length > 100) return 'Slug must be at most 100 characters.'
  if (!SLUG_REGEX.test(trimmed)) return 'Slug may only contain lowercase letters, numbers, and hyphens (e.g. "blue-suede-shoes").'
  return undefined
}

export function validateCategoryDescription(value: string): string | undefined {
  if (value.length > 500) return 'Description must be at most 500 characters.'
  return undefined
}

export interface CategoryFormValues {
  name: string
  slug: string
  description: string
}

export function validateCategoryForm(
  values: CategoryFormValues,
): CategoryFormErrors {
  return {
    name: validateCategoryName(values.name),
    slug: validateCategorySlug(values.slug),
    description: validateCategoryDescription(values.description),
  }
}
