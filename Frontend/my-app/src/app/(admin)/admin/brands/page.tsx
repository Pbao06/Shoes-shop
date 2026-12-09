'use client';

import { useMemo, useState, useEffect, type FormEvent } from 'react';
import { useAdminBrands } from '@/hooks/admin';
import { adminBrandService } from '@/services/admin';
import { useToast } from '@/components/ui/Toast';
import { Award, Plus, Search, Trash2, Pencil, RefreshCcw } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import type { AdminBrand } from '@/types/admin/products';
import { validateBrandForm, type BrandFormErrors } from '@/libs/adminBrandValidation';

export default function AdminBrandsPage() {
  const { brands, loading, error, refetch } = useAdminBrands();
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteModal, setDeleteModal] = useState<{ open: boolean; id: number; name: string } | null>(null);

  const filteredBrands = useMemo(() => {
    if (!searchQuery.trim()) return brands;
    const q = searchQuery.toLowerCase();
    return brands.filter((brand) => brand.name.toLowerCase().includes(q));
  }, [brands, searchQuery]);

  const handleDelete = async (id: number, name: string) => {
    setDeletingId(id);
    try {
      await adminBrandService.delete(id);
      refetch();
      showToast('Brand deleted successfully');
    } catch {
      showToast('Failed to delete brand. It may contain products.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div data-testid="admin-brands-loading" className="px-6 py-10 md:px-12 md:py-16">
        <div className="mb-10">
          <div className="h-8 w-32 bg-[#1a1714]/10" />
          <div className="mt-2 h-3 w-64 bg-[#1a1714]/10" />
        </div>
        <div className="border border-[#1a1714]/10 bg-[#fcfbf8]">
          <div className="space-y-0">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-16 w-full border-b border-[#1a1714]/10 bg-[#1a1714]/[0.02] animate-pulse" />
            ))}
          </div>
      </div>
    </div>
  );
}

  if (error) {
    return (
      <div data-testid="admin-brands-error" className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-16">
        <p className="font-serif text-2xl text-[#1a1714]">Failed to load brands</p>
        <p className="mt-2 text-[13px] tracking-[0.02em] text-[#1a1714]/60">{error}</p>
        <button
          type="button"
          data-testid="brands-retry"
          onClick={refetch}
          className="mt-8 flex items-center gap-2 border border-[#1a1714]/10 px-6 py-3 text-[11px] font-medium uppercase tracking-[0.18em] text-[#1a1714] transition-colors hover:border-[#1a1714] hover:text-[#1a1714]"
        >
          <RefreshCcw strokeWidth={1.4} className="h-4 w-4" />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div data-testid="admin-brands-page" className="px-6 py-10 md:px-12 md:py-16">
      <div className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 data-testid="brands-title" className="font-serif text-3xl tracking-[-0.03em] md:text-4xl">Brands</h1>
          <p className="mt-2 text-[13px] tracking-[0.02em] text-[#1a1714]/60">
            Manage your product brands.
          </p>
        </div>
        <BrandFormTrigger refetch={refetch} brands={brands} />
      </div>

      <div className="border border-[#1a1714]/10 bg-[#fcfbf8]">
        <div className="border-b border-[#1a1714]/10 px-6 py-5 md:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-serif text-xl tracking-[-0.02em]">All Brands</h2>
              <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-[#1a1714]/60">
                {filteredBrands.length} {filteredBrands.length === 1 ? 'brand' : 'brands'}
              </p>
            </div>
            <div className="relative">
              <Search strokeWidth={1.4} className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1a1714]/50" />
              <input
                data-testid="brands-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search brands..."
                className="w-full border border-[#1a1714]/10 bg-[#fcfbf8] py-2.5 pl-9 pr-4 text-[13px] outline-none transition-colors focus:border-[#1a1714] placeholder:text-[#1a1714]/40"
              />
            </div>
          </div>
        </div>

        {filteredBrands.length === 0 ? (
          <div data-testid="brands-empty" className="px-6 py-20 text-center md:px-8">
            <Award strokeWidth={1.4} className="mx-auto h-8 w-8 text-[#1a1714]/30" />
            <p className="mt-4 text-[13px] tracking-[0.02em] text-[#1a1714]/60">
              {searchQuery ? 'No brands match your search.' : 'No brands yet.'}
            </p>
            {!searchQuery && <BrandFormTrigger refetch={refetch} brands={brands} />}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table data-testid="brands-table" className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#1a1714]/10 text-[11px] uppercase tracking-[0.16em] text-[#1a1714]/60">
                  <th className="px-6 py-4 font-medium md:px-8">Name</th>
                  <th className="px-4 py-4 font-medium">Description</th>
                  <th className="px-4 py-4 font-medium">Created At</th>
                  <th className="px-4 py-4 md:px-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1a1714]/10">
                {filteredBrands.map((brand) => (
                  <tr key={brand.id} data-testid={`brand-row-${brand.id}`} className="transition-colors hover:bg-[#1a1714]/[0.02]">
                    <td className="px-6 py-4 md:px-8">
                      <p data-testid={`brand-name-${brand.id}`} className="font-medium text-[#1a1714]">{brand.name}</p>
                    </td>
                    <td className="px-4 py-4 text-[#1a1714]/70">
                      <span data-testid={`brand-description-${brand.id}`} className="line-clamp-1">{brand.description || '—'}</span>
                    </td>
                    <td className="px-4 py-4 text-[#1a1714]/70">
                      <span data-testid={`brand-created-at-${brand.id}`}>
                        {new Date(brand.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </td>
                    <td className="px-4 py-4 md:px-8">
                      <div className="flex items-center gap-1">
                        <BrandFormTrigger brand={brand} refetch={refetch} brands={brands} />
                        <button
                          type="button"
                          data-testid={`delete-brand-button-${brand.id}`}
                          onClick={() => setDeleteModal({ open: true, id: brand.id, name: brand.name })}
                          disabled={deletingId === brand.id}
                          className="flex h-8 w-8 items-center justify-center text-[#1a1714]/70 transition-colors hover:text-[#1a1714] disabled:opacity-40"
                          aria-label="Delete brand"
                        >
                          <Trash2 strokeWidth={1.4} className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {deleteModal && (
        <Modal
          data-testid="brand-delete-modal"
          isOpen={deleteModal.open}
          onClose={() => setDeleteModal(null)}
          title="Delete Brand?"
          message={`Are you sure you want to delete "${deleteModal.name}"? This action cannot be undone.`}
          primaryLabel={deletingId === deleteModal.id ? 'Deleting...' : 'Delete'}
          secondaryLabel="Cancel"
          onPrimary={async () => {
            await handleDelete(deleteModal.id, deleteModal.name);
            setDeleteModal(null);
          }}
        />
      )}
    </div>
  );
}

function BrandFormTrigger({ brand, refetch, brands }: { brand?: AdminBrand; refetch: () => void; brands: AdminBrand[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const { showToast } = useToast();

  return (
    <>
      {!brand ? (
        <button
          type="button"
          data-testid="add-brand-button"
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center justify-center gap-2 border border-[#1a1714] bg-[#1a1714] px-6 py-3 text-[11px] font-medium uppercase tracking-[0.18em] text-[#fcfbf8] transition-opacity hover:opacity-80"
        >
          <Plus strokeWidth={1.4} className="h-4 w-4" />
          Add Brand
        </button>
      ) : (
        <button
          type="button"
          data-testid={`edit-brand-button-${brand.id}`}
          onClick={() => setIsOpen(true)}
          className="flex h-8 w-8 items-center justify-center text-[#1a1714]/70 transition-colors hover:text-[#1a1714]"
          aria-label="Edit brand"
        >
          <Pencil strokeWidth={1.4} className="h-4 w-4" />
        </button>
      )}

      <BrandFormModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        brand={brand}
        brands={brands}
        onSuccess={() => {
          setIsOpen(false);
          refetch();
          showToast(brand ? 'Brand updated successfully' : 'Brand created successfully');
        }}
      />
    </>
  );
}

function BrandFormModal({
  isOpen,
  onClose,
  brand,
  brands,
  onSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  brand?: AdminBrand;
  brands: AdminBrand[];
  onSuccess: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<BrandFormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const isEditing = Boolean(brand);

  useEffect(() => {
    if (isOpen && brand) {
      setName(brand.name);
      setDescription(brand.description || '');
      setError(null);
    }
    if (isOpen && !brand) {
      setName('');
      setDescription('');
      setError(null);
    }
  }, [isOpen, brand]);

  const validate = (): boolean => {
    const newErrors = validateBrandForm({ name, description });
    setErrors(newErrors);
    setTouched({
      name: true,
      description: true,
    });
    return !Object.values(newErrors).some((e) => e !== undefined);
  };

  const handleBlur = (field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const newErrors = validateBrandForm({ name, description });
    setErrors(newErrors);
  };

  // Client-side duplicate name check (case-insensitive, trimmed).
  // Ignores the item currently being edited.
  const isDuplicateName = (value: string): boolean => {
    const trimmed = value.trim().toLowerCase();
    if (!trimmed) return false;
    return brands.some(
      (b) =>
        b.id !== (isEditing && brand ? brand.id : 0) &&
        b.name.trim().toLowerCase() === trimmed,
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!validate()) {
      return;
    }

    if (isDuplicateName(name)) {
      setErrors((prev) => ({ ...prev, name: 'A brand with this name already exists.' }));
      setTouched((prev) => ({ ...prev, name: true }));
      return;
    }

    const payload = {
      name: name.trim(),
      description: description.trim() || undefined,
    };

    setSaving(true);
    try {
      if (isEditing && brand) {
        await adminBrandService.update(brand.id, payload);
      } else {
        await adminBrandService.create(payload);
      }
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save brand. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div data-testid="brand-form-modal" className="fixed inset-0 z-[200] flex items-center justify-center">
      <div
        className="absolute inset-0 bg-[#1a1714]/15 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative w-full max-w-[420px] mx-4 bg-[#fcfbf8] border border-[#1a1714]/10 shadow-[0_2px_12px_rgba(26,23,20,0.08)] p-8">
        <h2 data-testid="brand-form-title" className="font-serif text-3xl tracking-[-0.03em] text-[#1a1714]">
          {isEditing ? 'Edit Brand' : 'New Brand'}
        </h2>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {error && (
            <p data-testid="brand-form-error" className="text-[13px] text-red-600" role="alert">
              {error}
            </p>
          )}

          <label className="block">
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#1a1714]/60">
              Name <span className="text-red-600">*</span>
            </span>
            <input
              data-testid="brand-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => handleBlur('name')}
              placeholder="e.g. Atelier"
              className={`mt-3 w-full border-0 border-b border-[#1a1714]/20 bg-transparent py-3 text-[13px] text-[#1a1714] placeholder:text-[#1a1714]/30 focus:border-[#1a1714] focus:outline-none focus:ring-0 transition-colors ${errors.name ? 'border-red-600' : ''}`}
            />
            {touched.name && errors.name && (
              <p className="mt-1 text-[12px] text-red-600" role="alert">
                {errors.name}
              </p>
            )}
          </label>

          <label className="block">
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#1a1714]/60">
              Description
            </span>
            <textarea
              data-testid="brand-description-textarea"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => handleBlur('description')}
              placeholder="Short description..."
              className={`mt-3 w-full border border-[#1a1714]/10 bg-transparent px-4 py-3 text-[13px] text-[#1a1714] placeholder:text-[#1a1714]/30 focus:border-[#1a1714] focus:outline-none focus:ring-0 transition-colors ${errors.description ? 'border-red-600' : ''}`}
            />
            {touched.description && errors.description && (
              <p className="mt-1 text-[12px] text-red-600" role="alert">
                {errors.description}
              </p>
            )}
          </label>

          <div className="flex items-center justify-end gap-4 pt-2">
            <button
              data-testid="brand-form-cancel"
              type="button"
              onClick={onClose}
              className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Cancel
            </button>
            <button
              data-testid="brand-form-submit"
              type="submit"
              disabled={saving}
              className="bg-foreground text-background px-6 py-4 text-[10px] uppercase tracking-[0.24em] transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? 'Saving...' : isEditing ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

