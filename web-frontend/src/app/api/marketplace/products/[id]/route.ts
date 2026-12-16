import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { Product } from '@/lib/models/MarketplaceModels';
import mongoose from 'mongoose';
import { ownsOrAdmin, requireUser } from '@/lib/auth/guard';
import { pick } from '@/lib/security/input';

/** Fields a farmer may edit on their product (not farmerId, reviews, ratings, …). */
const EDITABLE = ['name', 'description', 'price', 'quantity', 'unit', 'category', 'images', 'location', 'organic', 'harvestDate'] as const;

// GET /api/marketplace/products/[id] - Get single product
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    if (!mongoose.Types.ObjectId.isValid(params.id)) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }
    await connectDB();

    const product = await Product.findById(params.id)
      .populate('farmerId', 'name rating location')
      .populate('reviews.userId', 'name profileImage');

    if (!product) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, product });
  } catch (error) {
    console.error('Error fetching product:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch product' },
      { status: 500 },
    );
  }
}

// PUT /api/marketplace/products/[id] - Update product (Farmer only)
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await connectDB();

    const body = await request.json();

    const product = await Product.findById(params.id);
    if (!product) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    if (!ownsOrAdmin(auth.user, product.farmerId)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized to update this product' },
        { status: 403 },
      );
    }

    const updatedProduct = await Product.findByIdAndUpdate(params.id, { $set: pick(body, EDITABLE) }, { returnDocument: 'after', runValidators: true })
      .populate('farmerId', 'name rating location');

    return NextResponse.json({ success: true, product: updatedProduct, message: 'Product updated successfully' });
  } catch (error) {
    console.error('Error updating product:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update product' },
      { status: 500 },
    );
  }
}

// DELETE /api/marketplace/products/[id] - Delete product (Farmer only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await connectDB();

    const product = await Product.findById(params.id);
    if (!product) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    if (!ownsOrAdmin(auth.user, product.farmerId)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized to delete this product' },
        { status: 403 },
      );
    }

    await Product.findByIdAndDelete(params.id);

    return NextResponse.json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Error deleting product:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete product' },
      { status: 500 },
    );
  }
}
