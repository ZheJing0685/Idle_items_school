<template>
  <div class="buyer-fields">
    <details><summary>交易说明</summary><p class="trade-rules">{{campus.rules}}</p></details>
    <div>
      <label for="buyer-name-input">收货人姓名</label>
      <input id="buyer-name-input" v-model="buyer.buyerName" class="buyer-field" placeholder="请输入收货人姓名" />
    </div>
    <div>
      <label for="buyer-phone-input">联系电话</label>
      <input id="buyer-phone-input" v-model="buyer.buyerPhone" type="tel" class="buyer-field" placeholder="请输入手机号" />
    </div>
    <div>
      <label for="buyer-address-input">收货地址</label>
      <input id="buyer-address-input" v-model="buyer.buyerAddress" class="buyer-field" placeholder="请输入详细地址（校区、宿舍楼等）" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { campus } from '@/campus';
import type { CreateOrderRequest } from '@/types/api';

const buyer = defineModel<Omit<CreateOrderRequest, 'itemId'>>({ required: true });
</script>

<style scoped>
.buyer-fields {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.buyer-fields label {
  display: block;
  margin-bottom: 4px;
  color: var(--text-primary, #333);
  font-size: 13px;
  font-weight: 600;
}

.buyer-field {
  box-sizing: border-box;
  width: 100%;
  padding: 10px 12px;
  border: 1.5px solid var(--border, #e0e0e0);
  border-radius: 8px;
  outline: none;
  font-size: 14px;
  transition: border-color 0.15s;
}

@media (max-width: 767px) {
  .buyer-field {
    font-size: 16px;
  }
}
</style>
