import { auth } from '../firebase';

export type FoodDietaryClassification = 'veg' | 'non_veg' | 'pending_review';
export type FoodClassificationSource = 'ai' | 'super_admin';

export interface ClassifyFoodRequestItem {
  foodDocId?: string;
  name: string;
  nameHi?: string;
  description?: string;
  category?: string;
  restaurantId?: string;
  restaurantName?: string;
  restaurantFoodType?: string;
  unit?: string;
  priceNote?: string;
  imageUrl?: string;
}

export interface ClassifyFoodResponseItem {
  foodDocId?: string;
  classification: FoodDietaryClassification;
  reason: string;
  source: 'ai';
  aiEvaluated: boolean;
}

export async function classifyFoodWithAI(
  input: ClassifyFoodRequestItem
): Promise<ClassifyFoodResponseItem> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return {
      foodDocId: input.foodDocId,
      classification: 'pending_review',
      reason: 'Sign-in required before automatic AI classification; marked for review.',
      source: 'ai',
      aiEvaluated: false,
    };
  }

  try {
    const idToken = await currentUser.getIdToken();
    const res = await fetch('/api/classify-food', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(input),
    });

    if (!res.ok) {
      return {
        foodDocId: input.foodDocId,
        classification: 'pending_review',
        reason: 'AI classification unavailable right now; marked for Super Admin review.',
        source: 'ai',
        aiEvaluated: false,
      };
    }

    const data = (await res.json()) as Partial<ClassifyFoodResponseItem>;
    const classification: FoodDietaryClassification =
      data.classification === 'veg' ||
      data.classification === 'non_veg' ||
      data.classification === 'pending_review'
        ? data.classification
        : 'pending_review';

    return {
      foodDocId: input.foodDocId,
      classification,
      reason:
        typeof data.reason === 'string' && data.reason.trim()
          ? data.reason.trim().slice(0, 220)
          : 'Classified by AI based on dish details.',
      source: 'ai',
      aiEvaluated: Boolean(data.aiEvaluated),
    };
  } catch {
    return {
      foodDocId: input.foodDocId,
      classification: 'pending_review',
      reason: 'Network error during AI classification; marked for Super Admin review.',
      source: 'ai',
      aiEvaluated: false,
    };
  }
}

export async function classifyFoodsBatchWithAI(
  items: ClassifyFoodRequestItem[]
): Promise<ClassifyFoodResponseItem[]> {
  if (items.length === 0) return [];
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return items.map((item) => ({
      foodDocId: item.foodDocId,
      classification: 'pending_review',
      reason: 'Sign-in required before AI batch classification.',
      source: 'ai',
      aiEvaluated: false,
    }));
  }

  const idToken = await currentUser.getIdToken();
  const out: ClassifyFoodResponseItem[] = [];

  for (let i = 0; i < items.length; i += 25) {
    const chunk = items.slice(i, i + 25);
    try {
      const res = await fetch('/api/classify-foods-batch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ items: chunk }),
      });

      if (!res.ok) {
        chunk.forEach((item) =>
          out.push({
            foodDocId: item.foodDocId,
            classification: 'pending_review',
            reason: 'AI batch classification unavailable; marked for Super Admin review.',
            source: 'ai',
            aiEvaluated: false,
          })
        );
        continue;
      }

      const data = (await res.json()) as { results?: Partial<ClassifyFoodResponseItem>[] };
      const results = Array.isArray(data.results) ? data.results : [];
      chunk.forEach((item, idx) => {
        const r = results[idx];
        const classification: FoodDietaryClassification =
          r?.classification === 'veg' ||
          r?.classification === 'non_veg' ||
          r?.classification === 'pending_review'
            ? r.classification
            : 'pending_review';
        out.push({
          foodDocId: item.foodDocId,
          classification,
          reason:
            typeof r?.reason === 'string' && r.reason.trim()
              ? r.reason.trim().slice(0, 220)
              : 'Classified by AI based on dish details.',
          source: 'ai',
          aiEvaluated: Boolean(r?.aiEvaluated),
        });
      });
    } catch {
      chunk.forEach((item) =>
        out.push({
          foodDocId: item.foodDocId,
          classification: 'pending_review',
          reason: 'Network error during AI batch classification; marked for review.',
          source: 'ai',
          aiEvaluated: false,
        })
      );
    }
  }

  return out;
}
