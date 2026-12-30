import { h, reactive } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import api from '@/api';
import { validatePhone } from '@/utils/validator';
import type { CreateOrderRequest } from '@/types/api';
import PurchaseFields from './components/PurchaseFields.vue';

function validationMessage(order: CreateOrderRequest) {
  if (!order.buyerName) return '请输入收货人姓名';
  if (!order.buyerPhone) return '请输入联系电话';
  if (!order.buyerAddress) return '请输入收货地址';
  if (!validatePhone(order.buyerPhone)) return '请输入正确的手机号';
  return '';
}

export async function confirmPurchase(itemId: number): Promise<boolean> {
  const buyer = reactive({ buyerName: '', buyerPhone: '', buyerAddress: '' });
  try {
    await ElMessageBox({
      title: '确认购买',
      message: h(PurchaseFields, { modelValue: buyer }),
      confirmButtonText: '确认下单',
      cancelButtonText: '取消',
      closeOnClickModal: false,
      async beforeClose(action, dialog, done) {
        if (dialog.confirmButtonLoading) return;
        if (action !== 'confirm') return done();

        const order = {
          itemId,
          buyerName: buyer.buyerName.trim(),
          buyerPhone: buyer.buyerPhone.trim(),
          buyerAddress: buyer.buyerAddress.trim(),
        };
        const message = validationMessage(order);
        if (message) {
          ElMessage.warning(message);
          return;
        }

        dialog.confirmButtonLoading = true;
        try {
          const response = await api.order.createOrder(order);
          if (response.code === 200) done();
          else ElMessage.error(response.message || '下单失败');
        } catch (error) {
          ElMessage.error(error instanceof Error ? error.message : '下单失败');
        } finally {
          dialog.confirmButtonLoading = false;
        }
      },
    });
    return true;
  } catch (action) {
    if (action !== 'cancel' && action !== 'close') throw action;
    return false;
  }
}
