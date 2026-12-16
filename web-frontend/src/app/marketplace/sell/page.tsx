'use client';
import { ImageUploader } from '@/components/marketplace/ImageUploader';

import { Suspense } from 'react';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { 
  MapPinIcon, 
  TagIcon,
  DocumentTextIcon,
  CurrencyRupeeIcon
} from '@heroicons/react/24/outline';

interface FormData {
  name: string;
  description: string;
  category: 'equipment' | 'livestock' | 'product';
  condition: 'new' | 'used';
  price: number;
  images: string[];
  location: string;
  tags: string[];
  quantity?: number;
  unit?: string;
  specifications: Record<string, any>;
}

const categories = [
  { id: 'equipment', name: 'Agricultural Equipment', icon: '🚜', description: 'Farm machinery, tools, and equipment' },
  { id: 'livestock', name: 'Livestock & Cattle', icon: '🐄', description: 'Cattle, poultry, and other farm animals' },
  { id: 'product', name: 'Agricultural Produce', icon: '🌾', description: 'Fresh fruits, vegetables, grains, and produce' },
];

const conditions = [
  { id: 'new', name: 'New', description: 'Brand new, never used' },
  { id: 'used', name: 'Used', description: 'Previously owned, good condition' },
];

const units = [
  { id: 'kg', name: 'Kilogram' },
  { id: 'quintal', name: 'Quintal' },
  { id: 'ton', name: 'Ton' },
  { id: 'piece', name: 'Piece' },
  { id: 'dozen', name: 'Dozen' },
  { id: 'box', name: 'Box' },
  { id: 'bag', name: 'Bag' },
];

const categorySpecs = {
  equipment: [
    { key: 'brand', label: 'Brand', type: 'text' },
    { key: 'model', label: 'Model', type: 'text' },
    { key: 'year', label: 'Year', type: 'number' },
    { key: 'hours', label: 'Operating Hours', type: 'number' },
    { key: 'fuelType', label: 'Fuel Type', type: 'select', options: ['Diesel', 'Petrol', 'Electric', 'CNG'] },
    { key: 'power', label: 'Power (HP)', type: 'number' },
  ],
  livestock: [
    { key: 'breed', label: 'Breed', type: 'text' },
    { key: 'age', label: 'Age', type: 'text' },
    { key: 'weight', label: 'Weight (kg)', type: 'number' },
    { key: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female'] },
    { key: 'vaccinated', label: 'Vaccinated', type: 'select', options: ['Yes', 'No'] },
    { key: 'healthStatus', label: 'Health Status', type: 'text' },
  ],
  product: [
    { key: 'moisture', label: 'Moisture (%)', type: 'number' },
    { key: 'minimumOrder', label: 'Minimum order (listing units)', type: 'number' },
    { key: 'delivery', label: 'Delivery or pickup arrangements', type: 'text' },
    { key: 'variety', label: 'Variety', type: 'text' },
    { key: 'grade', label: 'Grade', type: 'select', options: ['A', 'B', 'C', 'Premium'] },
    { key: 'harvestDate', label: 'Harvest Date', type: 'date' },
    { key: 'storage', label: 'Storage Method', type: 'text' },
    { key: 'organic', label: 'Organic Certified', type: 'select', options: ['Yes', 'No'] },
    { key: 'pesticideFree', label: 'Pesticide Free', type: 'select', options: ['Yes', 'No'] },
  ],
};

function SellListingPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get('category');
  
  const [hire, setHire] = useState(searchParams.get('rent') === '1');
  const [sharePhone, setSharePhone] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    name: '',
    description: '',
    category: (categoryParam as 'equipment' | 'livestock' | 'product') || 'equipment',
    condition: 'new',
    price: 0,
    images: [],
    location: '',
    tags: [],
    quantity: undefined,
    unit: '',
    specifications: {},
  });
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [tagInput, setTagInput] = useState('');
  // Handle tag input
  const handleTagAdd = () => {
    if (tagInput.trim() && !formData.tags.includes(tagInput.trim())) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, tagInput.trim()]
      }));
      setTagInput('');
    }
  };

  const handleTagRemove = (tagToRemove: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove)
    }));
  };

  // Handle specification changes
  const handleSpecChange = (key: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      specifications: {
        ...prev.specifications,
        [key]: value
      }
    }));
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    if (!formData.name || !formData.description || !formData.price || !formData.location) {
      setError('Please fill in all required fields');
      return;
    }

    if (formData.images.length === 0) {
      setError('Please upload at least one image');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const fields = new FormData(e.currentTarget);
      const rental = hire && formData.category === 'equipment' ? {
        dailyRate: Number(fields.get('dailyRate')), radius: Number(fields.get('radius')),
        from: fields.get('from'), until: fields.get('until'), operator: fields.get('operator'),
        fuel: fields.get('fuel'), terms: fields.get('terms'),
      } : undefined;
      const listingData = {
        ...formData,
        specifications: { ...formData.specifications, rental },
        sharePhone,
        price: Number(formData.price),
        quantity: formData.quantity ? Number(formData.quantity) : undefined,
      };

      const response = await fetch(`/api/marketplace/${formData.category}`, {
        method: 'POST',
        headers: {
          ...(localStorage.getItem('token') ? { Authorization: `Bearer ${localStorage.getItem('token')}` } : {}),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(listingData),
      });

      const result = await response.json();

      if (result.success) {
        setSuccess(true);
        setTimeout(() => {
          router.push(`/marketplace/${formData.category}`);
        }, 2000);
      } else {
        setError(result.error || 'Failed to create listing');
      }
    } catch (err) {
      setError('Failed to create listing');
      console.error('Submit error:', err);
    } finally {
      setLoading(false);
    }
  };

  const selectedCategory = categories.find(cat => cat.id === formData.category);

  if (success) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 max-w-md w-full mx-4">
          <div className="text-center">
            <div className="text-green-500 text-6xl mb-4">✅</div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Listing Created!</h2>
            <p className="text-gray-600 mb-6">
              Your listing has been submitted for review. It will be published once approved.
            </p>
            <button
              onClick={() => router.push(`/marketplace/${formData.category}`)}
              className="w-full bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-medium"
            >
              View Category
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Sell Your Items</h1>
              <p className="mt-2 text-gray-600">
                List your agricultural equipment, livestock, or produce for sale
              </p>
            </div>
            <div className="flex items-center space-x-3">
              <Link
                href="/marketplace/sell/enhanced"
                className="inline-flex items-center px-4 py-2 border border-green-600 text-sm font-medium rounded-md text-green-600 bg-white hover:bg-green-50 transition-colors duration-200"
              >
                <span className="mr-2">✨</span>
                AI-Assisted Listing
              </Link>
              <button
                onClick={() => router.back()}
                className="text-gray-600 hover:text-gray-900"
              >
                ← Back
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Category Selection */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Category</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, category: category.id as any }))}
                  className={`p-4 rounded-lg border-2 text-left transition-colors duration-200 ${
                    formData.category === category.id
                      ? 'border-green-500 bg-green-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="text-2xl mb-2">{category.icon}</div>
                  <h3 className="font-medium text-gray-900">{category.name}</h3>
                  <p className="text-sm text-gray-600">{category.description}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Basic Information */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Basic Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Item Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  placeholder="Enter item name"
                  required
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description *
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  placeholder="Describe your item in detail"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Condition *
                </label>
                <select
                  value={formData.condition}
                  onChange={(e) => setFormData(prev => ({ ...prev, condition: e.target.value as any }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  required
                >
                  {conditions.map((condition) => (
                    <option key={condition.id} value={condition.id}>
                      {condition.name} - {condition.description}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Price (₹) *
                </label>
                <input
                  type="number"
                  value={formData.price}
                  onChange={(e) => setFormData(prev => ({ ...prev, price: Number(e.target.value) }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  placeholder="Enter price"
                  min="0"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Quantity
                </label>
                <input
                  type="number"
                  value={formData.quantity || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, quantity: Number(e.target.value) }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  placeholder="Enter quantity"
                  min="0"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Unit
                </label>
                <select
                  value={formData.unit}
                  onChange={(e) => setFormData(prev => ({ ...prev, unit: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                >
                  <option value="">Select unit</option>
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Location *
                </label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  placeholder="Enter your location"
                  required
                />
              </div>
            </div>
          </div>

          <section className="rounded-lg bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-xl font-semibold">Images</h2>
            <ImageUploader images={formData.images} maxImages={8}
              onChange={(images) => setFormData(prev => ({ ...prev, images }))} />
          </section>

          {/* Tags */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Tags</h2>
            <div className="space-y-4">
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleTagAdd())}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  placeholder="Add tags (press Enter to add)"
                />
                <button
                  type="button"
                  onClick={handleTagAdd}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  Add
                </button>
              </div>
              
              {formData.tags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {formData.tags.map((tag, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => handleTagRemove(tag)}
                        className="ml-2 text-gray-500 hover:text-gray-700"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Specifications */}
          {selectedCategory && categorySpecs[formData.category] && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Specifications</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {categorySpecs[formData.category].map((spec) => (
                  <div key={spec.key}>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      {spec.label}
                    </label>
                    {spec.type === 'select' ? (
                      <select
                        value={formData.specifications[spec.key] || ''}
                        onChange={(e) => handleSpecChange(spec.key, e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                      >
                        <option value="">Select {spec.label}</option>
                        {spec.options?.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={spec.type}
                        step={spec.type === 'number' ? 'any' : undefined}
                        min={spec.key === 'moisture' ? 0 : spec.key === 'minimumOrder' ? 0.01 : undefined}
                        max={spec.key === 'moisture' ? 100 : undefined}
                        value={formData.specifications[spec.key] || ''}
                        onChange={(e) => handleSpecChange(spec.key, e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                        placeholder={`Enter ${spec.label.toLowerCase()}`}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {formData.category === 'equipment' && <section className="rounded-lg border bg-green-50 p-5">
            <label className="font-semibold"><input type="checkbox" checked={hire} onChange={e=>setHire(e.target.checked)} /> Also offer this item for rent</label>
            {hire && <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label>Daily rental rate (₹)<input className="block w-full rounded border p-2" name="dailyRate" type="number" required min="0.01" step="0.01"/></label>
              <label>Service radius (km)<input className="block w-full rounded border p-2" name="radius" type="number" required min="1" max="2000"/></label>
              {['from','until'].map(n=><label key={n}>Available {n}<input className="block w-full rounded border p-2" name={n} type="date" required/></label>)}
              {['operator','fuel'].map(n=><label key={n} className="capitalize">{n}<select className="block w-full rounded border p-2" name={n}><option>Not included</option><option>Included</option></select></label>)}
              <label className="sm:col-span-2">Booking and return terms<textarea className="block w-full rounded border p-2" name="terms" required minLength={5} maxLength={500}/></label>
            </div>}
          </section>}

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-600">{error}</p>
            </div>
          )}

          <label className="block text-gray-800">
            <input type="checkbox" checked={sharePhone} onChange={e => setSharePhone(e.target.checked)} />
            {' '}Show my account phone number publicly so buyers can call me.
          </label>
          {formData.category !== 'livestock' && <p>Listings expire 30 days after submission. Edit and resubmit to renew.</p>}

          {/* Submit Button */}
          <div className="flex justify-end space-x-4">
            <button
              type="button"
              onClick={() => router.back()}
              className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Creating...' : 'Create Listing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Next 15 requires a Suspense boundary around components that read useSearchParams().
export default function SellListingPage() {
  return (
    <Suspense fallback={null}>
      <SellListingPageContent />
    </Suspense>
  );
}
