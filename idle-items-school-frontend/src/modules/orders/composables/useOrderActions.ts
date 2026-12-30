import { ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import api from '@/api';
import type { OrderSummary } from '@/types/order';
import type { OrderAction } from '@/utils/business/orderFlow';

interface OrderOperation {
  confirmation?: string;
  submit: (id: number) => Promise<unknown>;
  success: string;
  failure: string;
}

async function applyRefund(id: number) {
  const { value } = await ElMessageBox.prompt('请输入退款原因', '申请退款', {
    confirmButtonText: '提交申请',
    cancelButtonText: '取消',
    inputPlaceholder: '请描述退款原因...',
    inputValidator: (reason) => (reason && reason.trim() ? true : '请输入退款原因'),
    inputType: 'textarea',
    type: 'warning',
  });
  await api.order.applyRefund(id, { reason: value.trim() });
}

const operations: Record<Exclude<OrderAction['key'], 'review'>, OrderOperation> = {
  pay: {
    confirmation: '确认支付该订单？',
    submit: id => api.order.payOrder(id),
    success: '支付成功',
    failure: '支付失败',
  },
  cancel: {
    confirmation: '确认取消该订单？',
    submit: id => api.order.cancelOrder(id, '用户主动取消'),
    success: '订单已取消',
    failure: '取消失败',
  },
  ship: {
    confirmation: '确认已准备好发货？',
    submit: id => api.order.shipOrder(id),
    success: '发货成功',
    failure: '发货失败',
  },
  confirmReceive: {
    confirmation: '确认已收到货物？',
    submit: id => api.order.confirmReceive(id),
    success: '已确认收货',
    failure: '确认收货失败',
  },
  applyRefund: {
    submit: applyRefund,
    success: '退款申请已提交',
    failure: '退款申请失败',
  },
};

export function useOrderActions(reloadOrders: () => Promise<void>) {
  const showReviewDialog = ref(false);
  const currentReviewOrder = ref<OrderSummary | null>(null);
  const reviewRating = ref(5);
  const reviewContent = ref('');

  function openReview(order: OrderSummary) {
    if (order.reviewed) {
      ElMessage.info('该订单已评价');
      return;
    }
    currentReviewOrder.value = order;
    reviewRating.value = 5;
    reviewContent.value = '';
    showReviewDialog.value = true;
  }

  async function submitReview() {
    const order = currentReviewOrder.value;
    if (!order) return;
    const content = reviewContent.value.trim();
    if (!content) {
      ElMessage.warning('请输入评价内容');
      return;
    }
    try {
      await api.review.createReview(order.id, {
        itemId: order.itemId,
        rating: reviewRating.value,
        content,
        isAnonymous: false,
      });
      ElMessage.success('评价成功');
      showReviewDialog.value = false;
      await reloadOrders();
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '评价失败');
    }
  }

  async function handleAction(key: OrderAction['key'], order: OrderSummary) {
    if (key === 'review') return openReview(order);
    const operation = operations[key];
    if (!operation) return;
    try {
      if (operation.confirmation) {
        await ElMessageBox.confirm(operation.confirmation, '提示', { type: 'warning' });
      }
      await operation.submit(order.id);
      ElMessage.success(operation.success);
      await reloadOrders();
    } catch (error) {
      if (error !== 'cancel' && error !== 'close') {
        ElMessage.error(error instanceof Error ? error.message : operation.failure);
      }
    }
  }

  return { handleAction, showReviewDialog, currentReviewOrder, reviewRating, reviewContent, submitReview };
}
