import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '../../../../../../lib/mongodb';
import mongoose from 'mongoose';

import MarketplaceListing from '@/lib/models/MarketplaceListing';
import { ownsOrAdmin, requireUser } from '@/lib/auth/guard';
import { listingExpiry, parseListingInput } from '@/lib/marketplace/listingInput';

// No sample/demo fallback: if the listing is not in the database, this returns
// 404, and a database outage returns 503. Invented products, sellers, counts,
// return policies or guarantees must never be served as real listings.
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const listingId = params.id;

  if (!mongoose.Types.ObjectId.isValid(listingId)) {
    return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });
  }

  try {
    await connectDB();
  } catch (dbError) {
    console.error('MongoDB connection failed while fetching listing:', (dbError as Error)?.message);
    return NextResponse.json(
      { success: false, error: 'Listings are temporarily unavailable' },
      { status: 503 }
    );
  }

  try {
    const listing = await MarketplaceListing.findById(listingId).select('-__v -moderationNote -verificationNote -verifiedBy');
    if (!listing || listing.status !== 'approved' || (listing.expiresAt && listing.expiresAt <= new Date())) {
      return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, listing });
  } catch (error) {
    console.error('Error fetching listing:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch listing' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    const listingId = params.id;
    const parsed = parseListingInput(await request.json().catch(() => ({})), { partial: true });
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }
    
    try {
      await connectDB();
      
      // Validate ObjectId
      if (!mongoose.Types.ObjectId.isValid(listingId)) {
        return NextResponse.json({
          success: false,
          error: 'Invalid listing ID format'
        }, { status: 400 });
      }
      
      const existing = await MarketplaceListing.findById(listingId)
        .select('sellerId category verificationStatus')
        .lean<{ sellerId?: string; category: string; verificationStatus?: string }>();
      if (!existing) {
        return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });
      }
      if (!ownsOrAdmin(auth.user, existing.sellerId)) {
        return NextResponse.json({ success: false, error: 'Not allowed to edit this listing' }, { status: 403 });
      }

      const listing = await MarketplaceListing.findByIdAndUpdate(
        listingId,
        {
          $set: {
            ...parsed.data,
            status: 'pending',
            expiresAt: listingExpiry(existing.category),
            // An edited listing loses its verified badge until an admin re-checks it.
            ...(existing.verificationStatus === 'verified' ? { verificationStatus: 'requested' } : {}),
            ...(parsed.data.specifications ? {} : { 'specifications.verifiedListing': false }),
          },
        },
        { returnDocument: 'after', runValidators: true }
      );
      
      if (!listing) {
        return NextResponse.json({
          success: false,
          error: 'Listing not found'
        }, { status: 404 });
      }
      
      return NextResponse.json({
        success: true,
        listing: listing,
        message: 'Listing updated successfully'
      });
    } catch (dbError) {
      console.warn('MongoDB connection failed:', dbError instanceof Error ? dbError.message : String(dbError));
      
      return NextResponse.json({
        success: false,
        error: 'Database connection failed'
      }, { status: 500 });
    }
  } catch (error) {
    console.error('Error updating listing:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to update listing'
    }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    const listingId = params.id;
    
    try {
      await connectDB();
      
      // Validate ObjectId
      if (!mongoose.Types.ObjectId.isValid(listingId)) {
        return NextResponse.json({
          success: false,
          error: 'Invalid listing ID format'
        }, { status: 400 });
      }
      
      const listing = await MarketplaceListing.findById(listingId).select('sellerId').lean<{ sellerId?: string }>();
      if (listing && !ownsOrAdmin(auth.user, listing.sellerId)) {
        return NextResponse.json({ success: false, error: 'Not allowed to delete this listing' }, { status: 403 });
      }
      if (listing) await MarketplaceListing.deleteOne({ _id: listingId });
      
      if (!listing) {
        return NextResponse.json({
          success: false,
          error: 'Listing not found'
        }, { status: 404 });
      }
      
      return NextResponse.json({
        success: true,
        message: 'Listing deleted successfully'
      });
    } catch (dbError) {
      console.warn('MongoDB connection failed:', dbError instanceof Error ? dbError.message : String(dbError));
      
      return NextResponse.json({
        success: false,
        error: 'Database connection failed'
      }, { status: 500 });
    }
  } catch (error) {
    console.error('Error deleting listing:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to delete listing'
    }, { status: 500 });
  }
}
