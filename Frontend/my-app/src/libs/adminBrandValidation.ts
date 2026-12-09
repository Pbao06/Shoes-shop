/**
 * adminBrandValidation — field-level validation for the admin brand form.
 *
 * Follows the same standard as adminProductValidation.ts:
 * - Each validator returns an error message string or `undefined` when valid.
 * - The composite `validateBrandForm` runs every validator and returns a
 *   partial object of field → message pairs for the form to render per-field
 *   error messages.
 */

const REQUIRED_MESSAGE = 'This field is required.'

const NAME_REGEX = /^[\p{L}\p{N} .'\-&]+$/u

export interface BrandFormErrors {
  name?: string
  description?: string
}

export function validateBrandName(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return REQUIRED_MESSAGE
  if (trimmed.length < 2) return 'Name must be at least 2 characters.'
  if (trimmed.length > 100) return 'Name must be at most 100 characters.'
  if (!NAME_REGEX.test(trimmed)) return "Name may only contain letters, numbers, spaces, hyphens, apostrophes, and dots."
  return undefined
}

export function validateBrandDescription(value: string): string | undefined {
  if (value.length > 500) return 'Description must be at most 500 characters.'
  return undefined
}

export interface BrandFormValues {
  name: string
  description: string
}

export function validateBrandForm(
  values: BrandFormValues,
): BrandFormErrors {
  return {
    name: validateBrandName(values.name),
    description: validateBrandDescription(values.description),
  }
}
