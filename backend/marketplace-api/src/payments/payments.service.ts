import { createHmac, timingSafeEqual } from 'crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Razorpay from 'razorpay';
import { PrismaService } from '../prisma/prisma.service';

/** JWT payload of the caller (see JwtStrategy): `sub` = user id. */
export type PaymentActor = { sub: string; role?: string };

@Injectable()
export class PaymentsService {
  private razorpay: Razorpay | null;

  constructor(
    private config: ConfigService,
    private prisma: PrismaService,
  ) {
    const id = config.get<string>('RAZORPAY_KEY_ID');
    const secret = config.get<string>('RAZORPAY_KEY_SECRET');
    this.razorpay =
      id && secret ? new Razorpay({ key_id: id, key_secret: secret }) : null;
  }

  /** Loads an order the actor may act on (owner, or ADMIN). Others get 404, not 403, to avoid id probing. */
  private async ownedOrder(orderId: string, actor: PaymentActor) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    if (!order || (order.userId !== actor.sub && actor.role !== 'ADMIN')) {
      throw new NotFoundException('Order');
    }
    return order;
  }

  async createRazorpayOrder(orderId: string, actor: PaymentActor) {
    const order = await this.ownedOrder(orderId, actor);
    if (order.paymentStatus === 'PAID')
      throw new BadRequestException('Order is already paid');
    const amountPaise = Math.round(Number(order.total) * 100);

    if (!this.razorpay) {
      if (process.env.NODE_ENV === 'production') {
        throw new BadRequestException('Payments are not configured');
      }
      return {
        mock: true,
        orderId: order.id,
        amountPaise,
        message: 'Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET for live orders',
      };
    }

    const rz = await this.razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: order.id,
      notes: { internalOrderId: order.id },
    });

    await this.prisma.order.update({
      where: { id: order.id },
      data: { razorpayOrderId: rz.id },
    });

    return { mock: false, razorpayOrder: rz };
  }

  /** Verify Razorpay's checkout signature for this order, then mark it paid (idempotent). */
  async verifyAndMarkPaid(
    orderId: string,
    actor: PaymentActor,
    p: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    },
  ) {
    const order = await this.ownedOrder(orderId, actor);
    const secret = this.config.get<string>('RAZORPAY_KEY_SECRET');
    if (!secret) throw new BadRequestException('Payments are not configured');
    if (!order.razorpayOrderId || order.razorpayOrderId !== p.razorpayOrderId) {
      throw new BadRequestException('Payment does not belong to this order');
    }
    const expected = createHmac('sha256', secret)
      .update(`${p.razorpayOrderId}|${p.razorpayPaymentId}`)
      .digest('hex');
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(p.razorpaySignature, 'hex');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new BadRequestException('Payment verification failed');
    }
    if (order.paymentStatus === 'PAID') return order;
    return this.prisma.order.update({
      where: { id: order.id },
      data: { paymentStatus: 'PAID', razorpayPaymentId: p.razorpayPaymentId },
    });
  }

  /** Local development helper only. */
  async mockComplete(orderId: string, actor: PaymentActor, paymentId: string) {
    if (process.env.NODE_ENV === 'production' || this.razorpay) {
      throw new ForbiddenException('Mock payments are disabled');
    }
    const order = await this.ownedOrder(orderId, actor);
    return this.prisma.order.update({
      where: { id: order.id },
      data: { paymentStatus: 'PAID', razorpayPaymentId: paymentId },
    });
  }
}
