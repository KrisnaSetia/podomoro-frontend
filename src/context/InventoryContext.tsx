import { useWorkspace, errorMessage } from '@/src/context/StoreHydrationBridge';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { receiveGoodsApi, type ReceiveStockPayload } from '@/src/services/inventoryService';

export function useInventory() {
  const {
    data: { products, stockMovements, stockTransfers },
    mutate,
  } = useWorkspace();
  const { showToast } = useUiFeedback();
  return {
    stockMovements,
    stockTransfers,
    async receiveGoods(payload: ReceiveStockPayload) {
      try {
        const product = products.find((p) => p.id === payload.productId);
        const parent = product?.parentUnitConfig;
        const base = product?.units[0];
        const converted =
          payload.unitId.startsWith('parent-') && parent && base
            ? {
                ...payload,
                unitId: base.id,
                qtyInUnit: (payload.qtyInUnit * parent.conversionToBase) / base.conversion,
                purchasePricePerUnit:
                  (payload.purchasePricePerUnit * base.conversion) / parent.conversionToBase,
              }
            : payload;
        const result = await mutate(() => receiveGoodsApi(converted));
        return {
          productId: payload.productId,
          activatedPendingCost: product?.costStatus === 'pending',
          marginWarnings: result.marginWarnings.map((w) => ({
            unitId: w.unitId,
            unitLabel: w.label,
            currentSellPrice: w.price,
            newCostPrice: w.newCostPrice,
            isLoss: w.price < w.newCostPrice,
            marginPercent: w.price ? ((w.price - w.newCostPrice) / w.price) * 100 : 0,
          })),
        };
      } catch (e) {
        showToast('error', errorMessage(e));
        return null;
      }
    },
  };
}
