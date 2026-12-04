import "server-only";
import { z } from "zod";
import { chatModel } from "./model";

export interface RecipeIngredient {
  item: string;
  search_term: string;
  quantity_note: string;
  pantry_staple: boolean;
}

export interface RecipePlan {
  dish: string;
  servings: number;
  tip: string;
  ingredients: RecipeIngredient[];
}

const recipePlanSchema = z.object({
  dish: z.string().min(1),
  servings: z.number().int().positive(),
  tip: z.string().min(1),
  ingredients: z.array(z.object({
    item: z.string().min(1),
    search_term: z.string().refine(
     (value) => {
    const words = value.trim().split(/\s+/);
    return words[0] !== "" && words.length <= 3;
    },
    "Search term must contain 1 to 3 words."
   ),
    quantity_note: z.string().min(1),
    pantry_staple: z.boolean(),
  })),
});
export async function planRecipe(dish: string, servings: number, diet: string): Promise<RecipePlan> {
  const requestedDish = dish.trim();
  if (!requestedDish) throw new Error("Please name a dish to plan.");
  if (!Number.isInteger(servings) || servings < 1 || servings > 30) {
    throw new Error("Choose between 1 and 30 servings.");
  }

  const model = chatModel({ effort: "low", maxTokens: 3000 }).withStructuredOutput(recipePlanSchema, {
    method: "jsonSchema",
    name: "recipe_plan",
  });
  const plan = await model.invoke([
    "Plan a practical home-cooked dish using ingredients commonly available in India. List every ingredient needed, with quantities scaled to the requested servings and respecting the requested diet. If the dish is not food or is too unclear to identify, do not guess; return no ingredient list.",
    "For each ingredient, item is its normal cooking name. search_term must be 1 to 3 plain words a grocery store would sell, with no quantity or descriptive adjectives. quantity_note is the amount for these servings (for example, 400 g, 2 medium, or 1 tbsp). Mark salt, oil, water, sugar, and basic spices as pantry_staple when commonly kept in a kitchen. Give one short cooking tip.",
    `Dish: ${requestedDish}\nServings: ${servings}\nDiet: ${diet.trim() || "no restriction"}`,
  ].join("\n\n"));

  if (plan.servings !== servings) {
  throw new Error("Could not make a recipe plan for that dish. Please try again.");
}

if (plan.ingredients.length === 0) {
  throw new Error("Please enter a clear food dish so I can plan its ingredients.");
}

return plan;
}
