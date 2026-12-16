'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  ShoppingCartIcon,
  MapPinIcon,
  UserIcon,
  PhoneIcon,
  CalendarIcon,
  CurrencyRupeeIcon,
  ChatBubbleLeftRightIcon,
  ShareIcon,
  EyeIcon
} from '@heroicons/react/24/outline';
import { useCart } from '../../../../components/ProductCard';
import { toProductDetails, type ProductDetails } from '@/lib/marketplace/productDetails';

type LoadState = 'loading' | 'ready' | 'not-found' | 'unavailable';

function NotFound({ unavailable = false }: { unavailable?: boolean }) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center px-4">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">
          {unavailable ? 'Product temporarily unavailable' : 'Product Not Found'}
        </h1>
        <p className="text-gray-600 mb-8">
          {unavailable
            ? 'We could not load this listing right now. Please try again in a little while.'
            : 'The product you’re looking for doesn’t exist or is no longer listed.'}
        </p>
        <Link
          href="/farmers-market"
          className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
        >
          Back to Farmers Market
        </Link>
      </div>
    </div>
  );
}

export default function ProductDetailPage() {
  const params = useParams();
  const productId = params.id as string;
  const invalidId =
    !productId || productId === 'undefined' || productId === 'null' || productId === '';

  const [product, setProduct] = useState<ProductDetails | null>(null);
  const [state, setState] = useState<LoadState>(() => (invalidId ? 'not-found' : 'loading'));
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [activeTab, setActiveTab] = useState<'details' | 'specifications'>('details');
  const [showContactModal, setShowContactModal] = useState(false);

  const { addToCart, isInCart } = useCart();

  useEffect(() => {
    if (invalidId) {
      setProduct(null);
      setState('not-found');
      return;
    }

    let cancelled = false;
    (async () => {
      setState('loading');
      try {
        const response = await fetch(`/api/farmers-market/marketplace/${encodeURIComponent(productId)}`);
        if (cancelled) return;
        if (response.status === 404 || response.status === 400) {
          setState('not-found');
          return;
        }
        if (!response.ok) {
          setState('unavailable');
          return;
        }
        const data = await response.json();
        const details = data?.success ? toProductDetails(data.listing) : null;
        if (cancelled) return;
        setProduct(details);
        setState(details ? 'ready' : 'not-found');
      } catch {
        if (!cancelled) setState('unavailable');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [productId, invalidId]);

  if (state === 'loading') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading product details...</p>
        </div>
      </div>
    );
  }

  if (state !== 'ready' || !product) {
    return <NotFound unavailable={state === 'unavailable'} />;
  }

  const maxQuantity = product.quantity && product.quantity > 0 ? product.quantity : undefined;
  const unitLabel = product.unit || 'unit';
  const specEntries = Object.entries(product.specifications);

  const handleAddToCart = async () => {
    try {
      await addToCart(product.id, quantity);
      alert(`Added ${quantity} ${unitLabel}(s) to cart`);
    } catch (error: any) {
      alert(error.message || 'Failed to add to cart');
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: product.title,
          text: product.description,
          url: window.location.href,
        });
      } catch {
        /* user cancelled */
      }
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert('Link copied to clipboard');
    }
  };

  const formatPrice = (price: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price);

  const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

  const longDescription = product.description.length > 200;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb */}
        <nav className="flex mb-8" aria-label="Breadcrumb">
          <ol className="flex items-center space-x-4">
            <li>
              <Link href="/farmers-market" className="text-gray-500 hover:text-gray-700">
                Farmers Market
              </Link>
            </li>
            {product.category && (
              <li className="text-gray-500">
                <span aria-hidden="true">/</span>
                <span className="ml-4 capitalize">{product.category}</span>
              </li>
            )}
            <li className="text-gray-900 font-medium">
              <span aria-hidden="true" className="text-gray-500">/</span>
              <span className="ml-4">{product.title}</span>
            </li>
          </ol>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Product Images */}
          <div className="space-y-4">
            <div className="aspect-square bg-white rounded-lg overflow-hidden shadow-sm border border-gray-200 flex items-center justify-center">
              {product.images.length > 0 ? (
                <Image
                  src={product.images[selectedImage] ?? product.images[0]}
                  alt={product.title}
                  width={600}
                  height={600}
                  unoptimized
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-gray-400">No photo provided</span>
              )}
            </div>

            {product.images.length > 1 && (
              <div className="grid grid-cols-4 gap-2">
                {product.images.map((image, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedImage(index)}
                    className={`aspect-square bg-white rounded-lg overflow-hidden border-2 ${
                      selectedImage === index ? 'border-green-500' : 'border-gray-200'
                    }`}
                  >
                    <Image
                      src={image}
                      alt={`${product.title} ${index + 1}`}
                      width={150}
                      height={150}
                      unoptimized
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="space-y-6">
            <div>
              <div className="flex items-start justify-between">
                <div>
                  <h1 className="text-3xl font-bold text-gray-900 mb-2">{product.title}</h1>
                  {typeof product.views === 'number' && product.views > 0 && (
                    <div className="flex items-center text-sm text-gray-600 mb-4">
                      <EyeIcon className="h-4 w-4 mr-1" />
                      <span>{product.views} views</span>
                    </div>
                  )}
                </div>
                <button
                  onClick={handleShare}
                  className="p-2 rounded-full hover:bg-gray-100 transition-colors"
                  aria-label="Share"
                >
                  <ShareIcon className="h-6 w-6 text-gray-400" />
                </button>
              </div>

              <div className="flex items-center space-x-2 mb-4">
                <CurrencyRupeeIcon className="h-6 w-6 text-green-600" />
                <span className="text-3xl font-bold text-green-600">{formatPrice(product.price)}</span>
                {product.unit && <span className="text-gray-600">per {product.unit}</span>}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
                {product.location && (
                  <div className="flex items-center">
                    <MapPinIcon className="h-4 w-4 mr-1" />
                    <span>{product.location}</span>
                  </div>
                )}
                {product.createdAt && (
                  <div className="flex items-center">
                    <CalendarIcon className="h-4 w-4 mr-1" />
                    <span>Listed {formatDate(product.createdAt)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Description */}
            {product.description && (
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Description</h3>
                <p className="text-gray-600 leading-relaxed">
                  {showFullDescription || !longDescription
                    ? product.description
                    : `${product.description.substring(0, 200)}...`}
                </p>
                {longDescription && (
                  <button
                    onClick={() => setShowFullDescription(!showFullDescription)}
                    className="text-green-600 hover:text-green-700 font-medium mt-2"
                  >
                    {showFullDescription ? 'Show Less' : 'Read More'}
                  </button>
                )}
              </div>
            )}

            {/* Quantity and Add to Cart */}
            <div className="border-t border-gray-200 pt-6">
              <div className="flex items-center space-x-4 mb-4">
                <label className="text-sm font-medium text-gray-700">Quantity:</label>
                <div className="flex items-center border border-gray-300 rounded-md">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="px-3 py-2 text-gray-600 hover:text-gray-800"
                  >
                    -
                  </button>
                  <span className="px-4 py-2 border-x border-gray-300">{quantity}</span>
                  <button
                    onClick={() => setQuantity(maxQuantity ? Math.min(maxQuantity, quantity + 1) : quantity + 1)}
                    className="px-3 py-2 text-gray-600 hover:text-gray-800"
                  >
                    +
                  </button>
                </div>
                {maxQuantity && (
                  <span className="text-sm text-gray-500">({maxQuantity} available)</span>
                )}
              </div>

              <div className="flex space-x-4">
                <button
                  onClick={handleAddToCart}
                  disabled={isInCart(product.id)}
                  className={`flex-1 flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white transition-colors ${
                    isInCart(product.id)
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500'
                  }`}
                >
                  <ShoppingCartIcon className="h-5 w-5 mr-2" />
                  {isInCart(product.id) ? 'In Cart' : 'Add to Cart'}
                </button>
                {product.sellerPhone && (
                  <button
                    onClick={() => setShowContactModal(true)}
                    className="px-6 py-3 border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 rounded-md transition-colors"
                  >
                    <ChatBubbleLeftRightIcon className="h-5 w-5 mr-2 inline" />
                    Contact Seller
                  </button>
                )}
              </div>
              <p className="mt-3 text-xs text-gray-500">
                Kisaan Mela connects buyers and sellers; it does not inspect goods or offer returns or guarantees. Read our{' '}
                <Link href="/buyer-safety" className="text-green-700 underline">buyer safety</Link> and{' '}
                <Link href="/refund-policy" className="text-green-700 underline">refund policy</Link> pages before you pay.
              </p>
            </div>

            {/* Seller Info */}
            {product.sellerName && (
              <div className="border-t border-gray-200 pt-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Seller</h3>
                <div className="bg-white rounded-lg p-4 border border-gray-200 flex items-center space-x-3">
                  <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                    <UserIcon className="h-6 w-6 text-green-600" />
                  </div>
                  <span className="font-medium text-gray-900">{product.sellerName}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Product Details Tabs */}
        <div className="mt-12">
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex space-x-8">
              {([
                { id: 'details', label: 'Product Details' },
                ...(specEntries.length > 0 ? [{ id: 'specifications', label: 'Specifications' }] : []),
              ] as { id: 'details' | 'specifications'; label: string }[]).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2 px-1 border-b-2 font-medium text-sm ${
                    activeTab === tab.id
                      ? 'border-green-500 text-green-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="py-8">
            {activeTab === 'details' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
                {product.category && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Category:</span>
                    <span className="font-medium capitalize">{product.category}</span>
                  </div>
                )}
                {product.condition && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Condition:</span>
                    <span className="font-medium capitalize">{product.condition}</span>
                  </div>
                )}
                {maxQuantity && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Quantity Available:</span>
                    <span className="font-medium">{maxQuantity} {product.unit}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-600">Price:</span>
                  <span className="font-medium">
                    {formatPrice(product.price)}{product.unit ? ` per ${product.unit}` : ''}
                  </span>
                </div>
              </div>
            )}

            {activeTab === 'specifications' && specEntries.length > 0 && (
              <div className="bg-white rounded-lg border border-gray-200 overflow-hidden max-w-3xl">
                <table className="min-w-full divide-y divide-gray-200">
                  <tbody className="bg-white divide-y divide-gray-200">
                    {specEntries.map(([key, value]) => (
                      <tr key={key}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{key}</td>
                        <td className="px-6 py-4 text-sm text-gray-500">{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Contact Modal */}
      {showContactModal && product.sellerPhone && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Contact Seller</h3>
              <button
                onClick={() => setShowContactModal(false)}
                className="text-gray-400 hover:text-gray-600"
                aria-label="Close"
              >
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="space-y-4">
              {product.sellerName && (
                <div className="flex items-center space-x-3">
                  <UserIcon className="h-5 w-5 text-gray-400" />
                  <span className="text-gray-900">{product.sellerName}</span>
                </div>
              )}
              <div className="flex items-center space-x-3">
                <PhoneIcon className="h-5 w-5 text-gray-400" />
                <span className="text-gray-900">{product.sellerPhone}</span>
              </div>
            </div>
            <div className="mt-6 flex space-x-3">
              <button
                onClick={() => setShowContactModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors"
              >
                Close
              </button>
              <a
                href={`tel:${product.sellerPhone}`}
                className="flex-1 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-center"
              >
                Call Now
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
