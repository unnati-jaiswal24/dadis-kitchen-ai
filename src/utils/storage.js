import { SAMPLE_RECIPES } from '../data/sampleRecipes';

const STORAGE_KEY = 'dadis_kitchen_vault_v1';

export function loadVaultRecipes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return SAMPLE_RECIPES;
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved) || saved.length === 0) return SAMPLE_RECIPES;
    return saved;
  } catch {
    return SAMPLE_RECIPES;
  }
}

export function saveVaultRecipes(recipes) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes));
  } catch {
    // Ignore storage quota errors in prototype
  }
}

export function addRecipeToVault(recipe) {
  const existing = loadVaultRecipes();
  const updated = [recipe, ...existing.filter((r) => r.id !== recipe.id)];
  saveVaultRecipes(updated);
  return updated;
}

export function getRecipeById(id) {
  const all = loadVaultRecipes();
  return all.find((r) => r.id === id) || SAMPLE_RECIPES[0];
}
