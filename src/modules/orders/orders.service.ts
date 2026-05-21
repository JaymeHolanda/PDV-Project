import {
  Injectable, BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';

@Injectable()
export class OrdersService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateOrderDto, userId: string, tenantId: string) {
    // Valida que a sessão pertence ao tenant (anti-IDOR)
    const session = await this.prisma.tableSession.findFirst({
      where: { id: dto.tableSessionId, tenantId, status: 'OPEN' },
    });
    if (!session) throw new BadRequestException();

    return this.prisma.$transaction(async (tx) => {
      let totalCents = 0;
      const itemsData = [];

      for (const item of dto.items) {
        const product = await tx.product.findFirst({
          where: {
            id: item.productId,
            tenantId,
            isActive: true,
            isAvailable: true,
          },
        });
        if (!product) throw new BadRequestException('Produto indisponível ou não encontrado');

        totalCents += product.priceCents * item.quantity;
        itemsData.push({
          productId: item.productId,
          quantity: item.quantity,
          unitCents: product.priceCents, // Snapshot de preço
          notes: item.notes,
        });
      }

      return tx.order.create({
        data: {
          tenantId,
          tableSessionId: dto.tableSessionId,
          totalCents,
          createdById: userId,
          items: { create: itemsData },
        },
        include: { items: { include: { product: true } } },
      });
    });
  }

  async cancel(orderId: string, userId: string, tenantId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, tenantId, status: 'OPEN' },
    });
    if (!order) throw new BadRequestException();

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: { status: 'CANCELLED' },
    });

    console.log(JSON.stringify({
      event: 'ORDER_CANCELLED',
      orderId,
      actorId: userId,
      tenantId,
      ts: new Date().toISOString(),
    }));

    return updated;
  }

  async findBySession(sessionId: string, tenantId: string) {
    return this.prisma.order.findMany({
      where: { tableSessionId: sessionId, tenantId, status: { not: 'CANCELLED' } },
      include: { items: { include: { product: true } } },
    });
  }

  async updateItemQuantity(itemId: string, quantity: number, tenantId: string) {
    if (quantity <= 0) throw new BadRequestException('Quantidade deve ser maior que zero. Para remover, use a opção de cancelar o item.');

    return this.prisma.$transaction(async (tx) => {
      const orderItem = await tx.orderItem.findFirst({
        where: { id: itemId, order: { tenantId, status: 'OPEN' } },
        include: { order: true },
      });
      if (!orderItem) throw new BadRequestException('Item não encontrado ou pedido fechado');

      // Atualiza a quantidade do item
      await tx.orderItem.update({
        where: { id: itemId },
        data: { quantity },
      });

      // Recalcula o total do pedido
      const allItems = await tx.orderItem.findMany({
        where: { orderId: orderItem.orderId },
      });
      const newTotal = allItems.reduce((acc, item) => acc + (item.quantity * item.unitCents), 0);

      return tx.order.update({
        where: { id: orderItem.orderId },
        data: { totalCents: newTotal },
        include: { items: { include: { product: true } } },
      });
    });
  }
}