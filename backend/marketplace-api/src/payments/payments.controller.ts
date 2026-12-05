import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { PaymentsService, type PaymentActor } from './payments.service';

class MarkPaidDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  paymentId?: string;
}

class VerifyPaymentDto {
  @ApiProperty()
  @IsString()
  @MaxLength(100)
  razorpayOrderId!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(100)
  razorpayPaymentId!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(200)
  razorpaySignature!: string;
}

@ApiTags('payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private payments: PaymentsService) {}

  @Post('razorpay/order/:orderId')
  @Roles('BUYER')
  createRz(@CurrentUser() u: PaymentActor, @Param('orderId') orderId: string) {
    return this.payments.createRazorpayOrder(orderId, u);
  }

  /** Confirms a Razorpay checkout: HMAC signature + order ownership + matching Razorpay order id. */
  @Post('razorpay/verify/:orderId')
  @Roles('BUYER', 'ADMIN')
  verify(
    @CurrentUser() u: PaymentActor,
    @Param('orderId') orderId: string,
    @Body() body: VerifyPaymentDto,
  ) {
    return this.payments.verifyAndMarkPaid(orderId, u, body);
  }

  /** Development only: marks an order paid without Razorpay. Disabled in production or when Razorpay is configured. */
  @Post('razorpay/mock-complete/:orderId')
  @Roles('BUYER', 'ADMIN')
  mockComplete(
    @CurrentUser() u: PaymentActor,
    @Param('orderId') orderId: string,
    @Body() body: MarkPaidDto,
  ) {
    return this.payments.mockComplete(orderId, u, body.paymentId || 'mock_pay');
  }
}
