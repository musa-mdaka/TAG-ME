import { FormEvent, useState } from 'react';
import { Category } from '../../types/marketplace';
import { slugify } from '../../services/marketplaceService';

interface AdminCategoriesPanelProps {
  categories: Category[];
  onSaveCategory: (cat: Category, isNew: boolean) => Promise<void>;
  onSeedDefaults: () => Promise<void>;
}

const ICON_OPTIONS = [
  'Layers',
  'Home',
  'Car',
  'Truck',
  'Sparkles',
  'Laptop',
  'Briefcase',
  'GraduationCap',
  'Calendar',
  'Camera',
  'Heart',
  'PawPrint',
  'Wrench',
];

export function AdminCategoriesPanel({
  categories,
  onSaveCategory,
  onSeedDefaults,
}: AdminCategoriesPanelProps) {
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catSubs, setCatSubs] = useState('');
  const [catOrder, setCatOrder] = useState('13');
  const [catIcon, setCatIcon] = useState('Layers');
  const [saving, setSaving] = useState(false);

  const startEdit = (cat: Category) => {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatDesc(cat.description);
    setCatSubs(cat.subcategories.join(', '));
    setCatOrder(String(cat.displayOrder));
    setCatIcon(cat.icon || 'Layers');
  };

  const resetForm = () => {
    setEditingCat(null);
    setCatName('');
    setCatDesc('');
    setCatSubs('');
    setCatOrder(String(categories.length + 1));
    setCatIcon('Layers');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const slug = editingCat?.slug || slugify(catName) || `cat-${Date.now()}`;
      const categoryId = editingCat?.categoryId || `cat-${slug}`;
      await onSaveCategory(
        {
          categoryId,
          name: catName.trim(),
          slug,
          description: catDesc.trim(),
          icon: catIcon || 'Layers',
          subcategories: catSubs
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          active: editingCat ? editingCat.active : true,
          displayOrder: Number(catOrder || 99),
        },
        !editingCat
      );
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="apple-card p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-[#1D1D1F]">
            {editingCat ? `Edit Category: ${editingCat.name}` : 'Manage Marketplace Categories'}
          </h2>
          <button
            type="button"
            onClick={() => void onSeedDefaults()}
            className="px-4 py-2 rounded-full border border-black/[0.1] bg-[#F5F5F7] hover:bg-white text-xs font-semibold text-[#1D1D1F] cursor-pointer transition-colors"
          >
            Sync Default 12 Categories
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <input
            required
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Category name (e.g. Solar & Energy)"
            className="px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
          />
          <select
            aria-label="Category icon"
            value={catIcon}
            onChange={(e) => setCatIcon(e.target.value)}
            className="px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
          >
            {ICON_OPTIONS.map((ic) => (
              <option key={ic} value={ic}>
                Icon: {ic}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            value={catOrder}
            onChange={(e) => setCatOrder(e.target.value)}
            placeholder="Display order"
            className="px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm font-mono focus:bg-white focus:outline-none focus:border-[#0066CC]"
          />
          <input
            required
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            placeholder="Short category description"
            className="sm:col-span-3 px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
          />
          <input
            value={catSubs}
            onChange={(e) => setCatSubs(e.target.value)}
            placeholder="Subcategories (comma-separated)"
            className="sm:col-span-3 px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
          />
          <div className="sm:col-span-3 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer transition-colors"
            >
              {saving ? 'Saving...' : editingCat ? 'Save Category Changes' : 'Create Category'}
            </button>
            {editingCat && (
              <button
                type="button"
                onClick={resetForm}
                className="px-5 py-2.5 rounded-full border border-black/[0.1] text-xs font-semibold text-[#6E6E73] cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="apple-card divide-y divide-black/[0.06] overflow-hidden">
        {categories.map((c) => (
          <div key={c.categoryId} className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-sm text-[#1D1D1F]">
                {c.displayOrder}. {c.name}{' '}
                <span className="text-xs font-normal text-[#6E6E73]">
                  ({c.active ? 'Active' : 'Inactive'} · {c.icon})
                </span>
              </p>
              <p className="text-xs text-[#6E6E73] mt-0.5">{c.description}</p>
              <p className="text-xs text-[#6E6E73] mt-0.5">
                {c.subcategories.join(' · ') || 'No subcategories'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => startEdit(c)}
                className="px-4 py-1.5 rounded-full border border-black/[0.1] bg-[#F5F5F7] text-xs font-semibold text-[#1D1D1F] hover:bg-white cursor-pointer transition-colors"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => void onSaveCategory({ ...c, active: !c.active }, false)}
                className="px-4 py-1.5 rounded-full border border-black/[0.1] text-xs font-semibold text-[#1D1D1F] cursor-pointer"
              >
                {c.active ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
