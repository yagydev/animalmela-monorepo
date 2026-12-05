import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import mongoose from 'mongoose';
import { Product, User } from '@/lib/models/MarketplaceModels';
import { requireUser } from '@/lib/auth/guard';
import { isHttpUrl } from '@/lib/security/input';

// POST /api/marketplace/products/[id]/reviews - Add product review
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;
    const userId = auth.user.id; // reviewer is the signed-in user, never a body field

    if (!mongoose.Types.ObjectId.isValid(params.id)) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    await connectDB();
    
    const body = await request.json().catch(() => ({}));
    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ success: false, error: 'rating must be a whole number from 1 to 5' }, { status: 400 });
    }
    const comment = typeof body.comment === 'string' ? body.comment.slice(0, 2000) : '';
    const images = Array.isArray(body.images) ? body.images.filter(isHttpUrl).slice(0, 5) : [];

    const product = await Product.findById(params.id);
    if (!product) {
      return NextResponse.json({
        success: false,
        error: 'Product not found'
      }, { status: 404 });
    }

    // Check if user already reviewed this product
    const existingReview = product.reviews.find(
      (review: { userId: { toString(): string } }) => review.userId.toString() === userId
    );

    if (String(product.farmerId) === userId) {
      return NextResponse.json({ success: false, error: 'You cannot review your own product' }, { status: 400 });
    }

    if (existingReview) {
      return NextResponse.json({
        success: false,
        error: 'You have already reviewed this product'
      }, { status: 400 });
    }

    // Add review
    const review = {
      userId,
      rating,
      comment,
      images
    };

    product.reviews.push(review);

    // Recalculate average rating
    const totalRating = product.reviews.reduce((sum, r) => sum + r.rating, 0);
    product.averageRating = totalRating / product.reviews.length;
    product.totalReviews = product.reviews.length;

    await product.save();

    // Update farmer's overall rating
    const farmer = await User.findById(product.farmerId);
    if (farmer) {
      const farmerProducts = await Product.find({ farmerId: farmer._id });
      const allRatings = farmerProducts.flatMap(p => p.reviews.map(r => r.rating));
      
      if (allRatings.length > 0) {
        // User.rating is a number (0-5) with a separate totalRatings counter.
        await User.updateOne(
          { _id: farmer._id },
          {
            $set: {
              rating: allRatings.reduce((sum: number, r: number) => sum + r, 0) / allRatings.length,
              totalRatings: allRatings.length,
            },
          }
        );
      }
    }

    return NextResponse.json({
      success: true,
      review,
      message: 'Review added successfully'
    });
  } catch (error: any) {
    console.error('Error adding review:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to add review'
    }, { status: 500 });
  }
}

// GET /api/marketplace/products/[id]/reviews - Get product reviews
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await connectDB();
    
    const product = await Product.findById(params.id)
      .populate('reviews.userId', 'name profileImage')
      .select('reviews averageRating totalReviews');

    if (!product) {
      return NextResponse.json({
        success: false,
        error: 'Product not found'
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      reviews: product.reviews,
      averageRating: product.averageRating,
      totalReviews: product.totalReviews
    });
  } catch (error: any) {
    console.error('Error fetching reviews:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch reviews'
    }, { status: 500 });
  }
}
