"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Barcode,
  BookOpen,
  Camera,
  Check,
  Filter,
  Loader2,
  Plus,
  Save,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Utensils,
  X,
} from "lucide-react";
import type {
  DietType,
  FoodDatabaseMatch,
  FoodLogEntry,
  FoodLogItem,
  FoodRecipeInfo,
  MealCombo,
  MealSlot,
  TrackerPreferences,
  UserProfile,
} from "@/types/fitness";
import { fitnessRepo } from "@/lib/storage/repository";
import { INDIAN_FOOD_CATALOG, searchIndianCatalog } from "@/lib/nutrition/indianFoodCatalog";
import {
  getProfileConflicts,
  loadFoodIndex,
  loadFoodRecipe,
  scoreAndFilterFoods,
} from "@/lib/nutrition/foodSearch";
import {
  buildFoodLogItem,
  emptyNutrients,
  sumNutrientValues,
} from "@/lib/nutrition/intakeTracker";
import { compressFoodPhoto } from "@/lib/nutrition/imageCompress";

type LogTab = "photo" | "barcode" | "search";

interface FoodLoggerModalProps {
  open: boolean;
  onClose: () => void;
  userScope: string;
  profile: UserProfile | null;
  selectedDate: string;
  defaultMeal?: MealSlot;
  initialTab?: LogTab;
  editingEntry?: FoodLogEntry | null;
  trackerPrefs: TrackerPreferences;
  onSaved: (entry: FoodLogEntry) => void;
}

const MEAL_OPTIONS: { value: MealSlot; label: string }[] = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "snack", label: "Snack" },
  { value: "dinner", label: "Dinner" },
];

const ALLERGEN_FILTER_OPTIONS = [
  "dairy",
  "gluten",
  "nuts",
  "soy",
  "eggs",
  "fish",
  "shellfish",
  "sesame",
];

const DEFAULT_MEAL_COMBOS: MealCombo[] = [
  {
    id: "combo-roti-dal-sabzi",
    name: "2 Rotis + Dal + Sabzi",
    description: "2 whole wheat rotis (80g) + 1 katori dal (180g) + 1 katori Aloo gobhi sabzi (150g)",
    items: [
      { foodId: "indb-asc096", name: "Chapati/Roti", grams: 80, portionLabel: "2 rotis (80g)" },
      { foodId: "recipe-toor-dal-tadka", name: "Home-style Toor Dal Tadka (Jain-optional)", grams: 180, portionLabel: "1 katori (180g)" },
      { foodId: "indb-asc171", name: "Potato cauliflower (Aloo gobhi)", grams: 150, portionLabel: "1 katori (150g)" },
    ],
  },
  {
    id: "combo-idli-sambar",
    name: "3 Idlis + Sambar",
    description: "3 steamed idlis (120g) + 1 katori sambar (180g)",
    items: [
      { foodId: "indb-asc144", name: "Idli", grams: 120, portionLabel: "3 idlis (120g)" },
      { foodId: "indb-asc167", name: "Sambar", grams: 180, portionLabel: "1 katori (180g)" },
    ],
  },
  {
    id: "combo-poha-chai",
    name: "Kanda Poha + Garam Chai",
    description: "1 plate poha (180g) + 1 cup hot tea (200ml)",
    items: [
      { foodId: "recipe-kanda-poha", name: "Kanda Poha (Flattened Rice with Onion & Peanuts)", grams: 180, portionLabel: "1 plate (180g)" },
      { foodId: "indb-asc001", name: "Hot tea (Garam Chai)", grams: 200, portionLabel: "1 cup (200ml)" },
    ],
  },
];

export function FoodLoggerModal({
  open,
  onClose,
  userScope,
  profile,
  selectedDate,
  defaultMeal = "lunch",
  initialTab = "search",
  editingEntry = null,
  trackerPrefs,
  onSaved,
}: FoodLoggerModalProps) {
  const [tab, setTab] = useState<LogTab>(initialTab);
  const [step, setStep] = useState<"input" | "review">("input");
  const [inputMethod, setInputMethod] = useState<FoodLogEntry["inputMethod"]>("search");
  const [meal, setMeal] = useState<MealSlot>(defaultMeal);

  // Review items
  const [reviewItems, setReviewItems] = useState<FoodLogItem[]>([]);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [swappingItemId, setSwappingItemId] = useState<string | null>(null);
  const [swapQuery, setSwapQuery] = useState("");
  const [swapResults, setSwapResults] = useState<FoodDatabaseMatch[]>([]);
  const [swapLoading, setSwapLoading] = useState(false);

  // Photo scan state
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [photoCameraActive, setPhotoCameraActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const photoVideoRef = useRef<HTMLVideoElement>(null);
  const photoStreamRef = useRef<MediaStream | null>(null);

  // Barcode state
  const [barcodeInput, setBarcodeInput] = useState("");
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [barcodeError, setBarcodeError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraSupported, setCameraSupported] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const zxingControlsRef = useRef<{ stop: () => void } | null>(null);

  // Search / manual / recent / favourites / combos / filters
  const [searchQuery, setSearchQuery] = useState("");
  const [foodIndex, setFoodIndex] = useState<FoodDatabaseMatch[]>(INDIAN_FOOD_CATALOG);
  const [indexLoaded, setIndexLoaded] = useState(false);
  const [customFoods, setCustomFoods] = useState<FoodDatabaseMatch[]>([]);
  const [mealCombos, setMealCombos] = useState<MealCombo[]>([]);
  const [dietFilter, setDietFilter] = useState<DietType | "all">("all");
  const [jainOnly, setJainOnly] = useState(false);
  const [excludeAllergens, setExcludeAllergens] = useState<string[]>([]);
  const [showAllergenFilters, setShowAllergenFilters] = useState(false);
  const [searchResults, setSearchResults] = useState<FoodDatabaseMatch[]>(
    INDIAN_FOOD_CATALOG.slice(0, 8)
  );
  const [searchLoading, setSearchLoading] = useState(false);
  const [recentFoods, setRecentFoods] = useState<FoodDatabaseMatch[]>([]);
  const [favoriteFoods, setFavoriteFoods] = useState<FoodDatabaseMatch[]>([]);

  // Review step helpers (recipes, custom save, combos)
  const [expandedRecipes, setExpandedRecipes] = useState<
    Record<string, FoodRecipeInfo | "loading" | "none">
  >({});
  const [editingCustomItemId, setEditingCustomItemId] = useState<string | null>(null);
  const [customEditName, setCustomEditName] = useState("");
  const [customEditCal, setCustomEditCal] = useState("");
  const [customEditProtein, setCustomEditProtein] = useState("");
  const [customEditCarbs, setCustomEditCarbs] = useState("");
  const [customEditFat, setCustomEditFat] = useState("");
  const [showSaveCombo, setShowSaveCombo] = useState(false);
  const [comboNameInput, setComboNameInput] = useState("");

  // Manual entry fields
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualName, setManualName] = useState("");
  const [manualGrams, setManualGrams] = useState("150");
  const [manualCalories, setManualCalories] = useState("");
  const [manualProtein, setManualProtein] = useState("");
  const [manualCarbs, setManualCarbs] = useState("");
  const [manualFat, setManualFat] = useState("");
  const [manualFibre, setManualFibre] = useState("");
  const [suggestForDatabase, setSuggestForDatabase] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const syncOpenState = () => {
      if (!active) return;
      setCameraSupported(
        typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia)
      );
      setRecentFoods(fitnessRepo.getRecentFoods(userScope));
      setFavoriteFoods(fitnessRepo.getFavoriteFoods(userScope));
      setCustomFoods(fitnessRepo.getCustomFoods(userScope));
      setMealCombos(fitnessRepo.getMealCombos(userScope));

      if (editingEntry) {
        setStep("review");
        setMeal(editingEntry.meal);
        setInputMethod(editingEntry.inputMethod);
        setReviewItems(editingEntry.items);
        setPhotoDataUrl(editingEntry.photoDataUrl);
      } else {
        setStep("input");
        setTab(initialTab);
        setMeal(defaultMeal);
        setReviewItems([]);
        setPhotoDataUrl(undefined);
        setScanError(null);
        setBarcodeError(null);
        setSwappingItemId(null);
        setShowManualForm(false);
      }
    };

    const timer = setTimeout(syncOpenState, 0);

    if (!indexLoaded) {
      void loadFoodIndex().then((loaded) => {
        if (active && loaded.length > 0) {
          setFoodIndex(loaded);
          setIndexLoaded(true);
        }
      });
    }

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, editingEntry, initialTab, defaultMeal, userScope, indexLoaded]);

  // Cleanup camera streams when modal closes or tab switches
  useEffect(() => {
    if (!open || tab !== "barcode") {
      stopBarcodeCamera();
    }
    if (!open || tab !== "photo") {
      stopPhotoCamera();
    }
  }, [open, tab]);

  function stopPhotoCamera() {
    if (photoStreamRef.current) {
      photoStreamRef.current.getTracks().forEach((t) => t.stop());
      photoStreamRef.current = null;
    }
    if (photoVideoRef.current) {
      photoVideoRef.current.srcObject = null;
    }
    setPhotoCameraActive(false);
  }

  function stopBarcodeCamera() {
    if (zxingControlsRef.current) {
      try {
        zxingControlsRef.current.stop();
      } catch {
        // ignore stop errors
      }
      zxingControlsRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }

  async function startPhotoCamera() {
    setScanError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      cameraInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
      });
      photoStreamRef.current = stream;
      setPhotoCameraActive(true);
      if (photoVideoRef.current) {
        photoVideoRef.current.srcObject = stream;
        await photoVideoRef.current.play();
      }
    } catch {
      stopPhotoCamera();
      cameraInputRef.current?.click();
    }
  }

  async function capturePhotoFromCamera() {
    const video = photoVideoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    stopPhotoCamera();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.9)
    );
    if (blob) {
      const file = new File([blob], `meal-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });
      await handlePhotoSelected(file);
    }
  }

  const combinedCatalog = useMemo(
    () => [...customFoods, ...foodIndex],
    [customFoods, foodIndex]
  );

  // Fast debounced local search (<200ms) with alias, typo, and diet/allergen filters
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      const scored = scoreAndFilterFoods(
        combinedCatalog,
        searchQuery,
        {
          dietType: dietFilter,
          jainOnly,
          excludeAllergens,
        },
        profile,
        35
      );
      setSearchResults(scored.map((s) => s.food));
    }, 140);
    return () => clearTimeout(timer);
  }, [open, combinedCatalog, searchQuery, dietFilter, jainOnly, excludeAllergens, profile]);

  async function lookupFoods(query: string): Promise<FoodDatabaseMatch[]> {
    const localScored = scoreAndFilterFoods(
      combinedCatalog,
      query,
      { dietType: dietFilter, jainOnly, excludeAllergens },
      profile,
      20
    ).map((r) => r.food);
    const local = localScored.length > 0 ? localScored : searchIndianCatalog(query);
    try {
      const res = await fetch(`/api/nutrition?q=${encodeURIComponent(query)}`);
      if (!res.ok) return local;
      const json = (await res.json()) as { matches?: FoodDatabaseMatch[] };
      const remote = json.matches ?? [];
      const seen = new Set<string>();
      const merged: FoodDatabaseMatch[] = [];
      for (const item of [...local, ...remote]) {
        const key = `${item.source}:${item.name.toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          merged.push(item);
        }
      }
      return merged;
    } catch {
      return local;
    }
  }

  async function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      const scored = scoreAndFilterFoods(
        combinedCatalog,
        "",
        { dietType: dietFilter, jainOnly, excludeAllergens },
        profile,
        20
      );
      setSearchResults(scored.map((s) => s.food));
      return;
    }
    setSearchLoading(true);
    const matches = await lookupFoods(q);
    setSearchResults(matches);
    setSearchLoading(false);
  }

  function isFavorite(id: string): boolean {
    return favoriteFoods.some((f) => f.id === id);
  }

  function toggleFavorite(food: FoodDatabaseMatch) {
    const exists = isFavorite(food.id);
    const next = exists
      ? favoriteFoods.filter((f) => f.id !== food.id)
      : [food, ...favoriteFoods];
    setFavoriteFoods(next);
    fitnessRepo.saveFavoriteFoods(userScope, next);
  }

  function addMatchToReview(
    match: FoodDatabaseMatch,
    method: FoodLogEntry["inputMethod"],
    grams?: number
  ) {
    const item = buildFoodLogItem(
      match,
      grams ?? match.defaultServingGrams ?? 100,
      profile,
      { isEstimated: method === "photo" }
    );
    setInputMethod(method);
    setReviewItems((prev) => [...prev, item]);
    setStep("review");
  }

  function handleAddManualFood(e: React.FormEvent) {
    e.preventDefault();
    const name = manualName.trim();
    const grams = Math.max(1, Number(manualGrams) || 100);
    if (!name) return;

    const toPer100g = (raw: string): number | null => {
      if (raw.trim() === "") return null;
      const num = Number(raw);
      if (!Number.isFinite(num) || num < 0) return null;
      return Math.round(((num / grams) * 100) * 10) / 10;
    };

    const per100g = emptyNutrients();
    per100g.calories = toPer100g(manualCalories);
    per100g.proteinG = toPer100g(manualProtein);
    per100g.carbsG = toPer100g(manualCarbs);
    per100g.fatG = toPer100g(manualFat);
    per100g.fibreG = toPer100g(manualFibre);

    const match: FoodDatabaseMatch = {
      id: `custom-${Date.now()}`,
      name,
      source: "User Custom",
      sourceId: `custom-${Date.now()}`,
      licence: "User-entered",
      importDate: new Date().toISOString().slice(0, 10),
      confidence: "estimated",
      sourceDetail: suggestForDatabase
        ? "User-entered (suggested for database)"
        : "User-entered custom food",
      unitBasis: "100g",
      per100g,
      defaultServingGrams: grams,
      householdUnit: `${grams}g`,
      portions: [
        { label: `1 serving (${grams}g)`, grams, source: "User custom portion" },
        { label: "100g", grams: 100, source: "Standard 100g reference" },
      ],
      isDish: true,
      suggestForDatabase,
    };

    const nextCustom = [match, ...customFoods];
    setCustomFoods(nextCustom);
    fitnessRepo.saveCustomFoods(userScope, nextCustom);

    addMatchToReview(match, "manual", grams);
    setManualName("");
    setManualCalories("");
    setManualProtein("");
    setManualCarbs("");
    setManualFat("");
    setManualFibre("");
    setSuggestForDatabase(false);
    setShowManualForm(false);
  }

  function handleApplyCombo(combo: MealCombo) {
    const newItems: FoodLogItem[] = [];
    for (const ci of combo.items) {
      const found =
        combinedCatalog.find((f) => f.id === ci.foodId) ??
        scoreAndFilterFoods(combinedCatalog, ci.name, {}, profile, 1)[0]?.food;
      if (found) {
        newItems.push(
          buildFoodLogItem(found, ci.grams, profile, {
            householdLabel: ci.portionLabel || `${ci.grams}g`,
          })
        );
      }
    }
    if (newItems.length > 0) {
      setInputMethod("search");
      setReviewItems((prev) => [...prev, ...newItems]);
      setStep("review");
    }
  }

  function handleSaveCurrentAsCombo(e: React.FormEvent) {
    e.preventDefault();
    const name = comboNameInput.trim();
    if (!name || reviewItems.length === 0) return;
    const combo: MealCombo = {
      id: `combo-${Date.now()}`,
      name,
      description: reviewItems
        .map((i) => `${i.matchedFood.name} (${i.householdLabel || `${i.portionGrams}g`})`)
        .join(" + "),
      isCustom: true,
      items: reviewItems.map((i) => ({
        foodId: i.matchedFood.id,
        name: i.matchedFood.name,
        grams: i.portionGrams,
        portionLabel: i.householdLabel,
      })),
    };
    const next = [combo, ...mealCombos];
    setMealCombos(next);
    fitnessRepo.saveMealCombos(userScope, next);
    setComboNameInput("");
    setShowSaveCombo(false);
  }

  async function handleToggleRecipe(food: FoodDatabaseMatch) {
    if (expandedRecipes[food.id]) {
      setExpandedRecipes((prev) => {
        const copy = { ...prev };
        delete copy[food.id];
        return copy;
      });
      return;
    }
    if (food.recipe) {
      setExpandedRecipes((prev) => ({ ...prev, [food.id]: food.recipe! }));
      return;
    }
    setExpandedRecipes((prev) => ({ ...prev, [food.id]: "loading" }));
    const loaded = await loadFoodRecipe(food.id);
    setExpandedRecipes((prev) => ({
      ...prev,
      [food.id]: loaded ?? "none",
    }));
  }

  function handleSaveCustomVersion(item: FoodLogItem) {
    const name = customEditName.trim() || `${item.matchedFood.name} (Custom)`;
    const scale = item.portionGrams > 0 ? 100 / item.portionGrams : 1;
    const parseOpt = (val: string, fallback: number | null) => {
      if (val.trim() === "") return fallback;
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? Math.round(n * scale * 10) / 10 : fallback;
    };
    const newPer100g = {
      ...item.matchedFood.per100g,
      calories: parseOpt(customEditCal, item.matchedFood.per100g.calories),
      proteinG: parseOpt(customEditProtein, item.matchedFood.per100g.proteinG),
      carbsG: parseOpt(customEditCarbs, item.matchedFood.per100g.carbsG),
      fatG: parseOpt(customEditFat, item.matchedFood.per100g.fatG),
    };
    const customMatch: FoodDatabaseMatch = {
      ...item.matchedFood,
      id: `custom-${Date.now()}`,
      name,
      source: "User Custom",
      sourceId: `custom-${Date.now()}`,
      licence: "User-entered",
      importDate: new Date().toISOString().slice(0, 10),
      confidence: "estimated",
      sourceDetail: `Customised from ${item.matchedFood.name}`,
      per100g: newPer100g,
      defaultServingGrams: item.portionGrams,
      householdUnit: item.householdLabel || `${item.portionGrams}g`,
    };
    const nextCustom = [customMatch, ...customFoods];
    setCustomFoods(nextCustom);
    fitnessRepo.saveCustomFoods(userScope, nextCustom);
    setReviewItems((prev) =>
      prev.map((ri) =>
        ri.id === item.id
          ? buildFoodLogItem(customMatch, item.portionGrams, profile, {
              id: item.id,
              householdLabel: item.householdLabel,
              isEstimated: true,
            })
          : ri
      )
    );
    setEditingCustomItemId(null);
  }

  async function handlePhotoSelected(file: File | undefined) {
    if (!file) return;
    setScanError(null);
    setScanLoading(true);

    try {
      const compressed = await compressFoodPhoto(file);
      if (trackerPrefs.keepScannedPhotos) {
        setPhotoDataUrl(compressed.dataUrl);
      } else {
        setPhotoDataUrl(undefined);
      }

      const res = await fetch("/api/food-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: compressed.base64,
          mimeType: compressed.mimeType,
        }),
      });

      const json = (await res.json()) as {
        error?: string;
        message?: string;
        fallbackToManual?: boolean;
        items?: {
          name: string;
          grams: number;
          householdUnit: string;
          confidence: number;
        }[];
      };

      if (!res.ok || json.fallbackToManual || !json.items || json.items.length === 0) {
        setScanError(
          json.error ||
            json.message ||
            "Could not clearly identify the food. Please search or enter it manually."
        );
        setScanLoading(false);
        return;
      }

      const matchedItems: FoodLogItem[] = [];
      for (const detected of json.items) {
        const candidates = await lookupFoods(detected.name);
        const bestMatch: FoodDatabaseMatch = candidates[0] ?? {
          id: `unmatched-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: detected.name,
          source: "Manual",
          sourceDetail: "No database match found — swap or enter values",
          per100g: emptyNutrients(),
          defaultServingGrams: detected.grams,
          householdUnit: detected.householdUnit,
        };
        matchedItems.push(
          buildFoodLogItem(bestMatch, detected.grams, profile, {
            householdLabel: detected.householdUnit,
            confidence: detected.confidence,
            isEstimated: true,
          })
        );
      }

      setInputMethod("photo");
      setReviewItems(matchedItems);
      setStep("review");
    } catch (err) {
      setScanError(
        err instanceof Error
          ? err.message
          : "Photo processing failed. Try searching manually."
      );
    } finally {
      setScanLoading(false);
    }
  }

  async function lookupBarcode(code: string) {
    const clean = code.replace(/[^0-9A-Za-z]/g, "").trim();
    if (!clean) return;
    setBarcodeError(null);

    // Check local Indian/OFF index first for offline & instant barcode matching
    const localBarcodeMatch = combinedCatalog.find((f) => f.barcode === clean);
    if (localBarcodeMatch) {
      stopBarcodeCamera();
      addMatchToReview(localBarcodeMatch, "barcode");
      return;
    }

    setBarcodeLoading(true);
    try {
      const res = await fetch(
        `/api/nutrition/barcode?code=${encodeURIComponent(clean)}`
      );
      const json = (await res.json()) as {
        found?: boolean;
        error?: string;
        match?: FoodDatabaseMatch | null;
      };
      if (!res.ok || json.error) {
        setBarcodeError(json.error || "Barcode lookup failed.");
      } else if (!json.found || !json.match) {
        setBarcodeError(
          `No Open Food Facts entry found for barcode ${clean}. Try searching by name or manual entry.`
        );
      } else {
        stopBarcodeCamera();
        addMatchToReview(json.match, "barcode");
      }
    } catch {
      setBarcodeError("Could not reach Open Food Facts. Try searching manually.");
    } finally {
      setBarcodeLoading(false);
    }
  }

  async function startBarcodeCamera() {
    setBarcodeError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setBarcodeError("Camera access is unavailable. Enter the barcode digits below.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const DetectorCtor = (window as any).BarcodeDetector;
      if (DetectorCtor) {
        const detector = new DetectorCtor({
          formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"],
        });

        const scanFrame = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = (await detector.detect(videoRef.current)) as {
              rawValue?: string;
            }[];
            if (codes.length > 0 && codes[0].rawValue) {
              setBarcodeInput(codes[0].rawValue);
              await lookupBarcode(codes[0].rawValue);
              return;
            }
          } catch {
            // ignore transient detection frame errors
          }
          if (streamRef.current) {
            requestAnimationFrame(scanFrame);
          }
        };
        requestAnimationFrame(scanFrame);
        return;
      }

      // Fallback for desktop Chrome, Firefox, and iOS Safari using @zxing/browser
      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      const reader = new BrowserMultiFormatReader();
      if (!videoRef.current) return;
      const controls = await reader.decodeFromStream(
        stream,
        videoRef.current,
        (result) => {
          const text = result?.getText();
          if (text && streamRef.current) {
            setBarcodeInput(text);
            void lookupBarcode(text);
          }
        }
      );
      zxingControlsRef.current = controls;
    } catch {
      setBarcodeError("Camera permission denied or unavailable. Enter the barcode manually below.");
      stopBarcodeCamera();
    }
  }

  function updateItemPortion(itemId: string, newGrams: number, householdLabel?: string) {
    const safeGrams = Math.max(1, Math.min(2000, Math.round(newGrams)));
    setReviewItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? buildFoodLogItem(item.matchedFood, safeGrams, profile, {
              id: item.id,
              householdLabel: householdLabel || `${safeGrams}g`,
              confidence: item.confidence,
              isEstimated: item.isEstimated,
            })
          : item
      )
    );
  }

  async function handleSwapSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!swapQuery.trim()) return;
    setSwapLoading(true);
    const results = await lookupFoods(swapQuery.trim());
    setSwapResults(results);
    setSwapLoading(false);
  }

  function applySwap(itemId: string, newMatch: FoodDatabaseMatch) {
    setReviewItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? buildFoodLogItem(newMatch, item.portionGrams, profile, {
              id: item.id,
              confidence: item.confidence,
              isEstimated: item.isEstimated,
            })
          : item
      )
    );
    setSwappingItemId(null);
    setSwapResults([]);
    setSwapQuery("");
  }

  function removeItem(itemId: string) {
    setReviewItems((prev) => prev.filter((i) => i.id !== itemId));
  }

  function handleConfirmSave() {
    if (reviewItems.length === 0) return;
    const { totals, missingNutrients } = sumNutrientValues(
      reviewItems.map((i) => i.nutrients)
    );
    const entry: FoodLogEntry = {
      id: editingEntry?.id ?? `foodlog-${Date.now()}`,
      date: editingEntry?.date ?? selectedDate,
      meal,
      loggedAt: editingEntry?.loggedAt ?? new Date().toISOString(),
      inputMethod,
      items: reviewItems,
      totals,
      missingNutrients,
      hasEstimatedItems: reviewItems.some((i) => i.isEstimated),
      photoDataUrl: trackerPrefs.keepScannedPhotos ? photoDataUrl : undefined,
    };

    const existing = fitnessRepo.getFoodLogs(userScope);
    const updatedLogs = editingEntry
      ? existing.map((l) => (l.id === entry.id ? entry : l))
      : [entry, ...existing];
    fitnessRepo.saveFoodLogs(userScope, updatedLogs);

    // Update recent foods (skip synthetic manual entries without nutrition)
    const recent = [...recentFoods];
    for (const item of reviewItems) {
      const filtered = recent.filter((r) => r.id !== item.matchedFood.id);
      recent.splice(0, recent.length, item.matchedFood, ...filtered);
    }
    fitnessRepo.saveRecentFoods(userScope, recent.slice(0, 20));

    onSaved(entry);
    onClose();
  }

  if (!open) return null;

  const { totals: reviewTotals, missingNutrients: reviewMissing } =
    sumNutrientValues(reviewItems.map((i) => i.nutrients));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Log Food"
    >
      <div className="nb-card w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto bg-[var(--surface)] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b-[3px] border-[var(--border)] pb-3 mb-4">
          <div>
            <p className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--muted)]">
              {step === "review" ? "Step 2 — Review Before Saving" : "Step 1 — Log Food"}
            </p>
            <h2 className="text-xl font-bold font-[family-name:var(--font-archivo)]">
              {step === "review" ? "Review Meal & Portions" : "Add Food to Daily Intake"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close food logger"
            className="nb-btn bg-[var(--bg)] p-2 text-[var(--ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {step === "input" && (
          <div className="space-y-4">
            {/* Three logging modes */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setTab("photo")}
                className={`nb-btn flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-mono font-bold uppercase ${
                  tab === "photo"
                    ? "bg-[var(--terracotta)] text-[#141414]"
                    : "bg-[var(--bg)] text-[var(--ink)]"
                }`}
              >
                <Camera className="h-4 w-4" />
                Photo
              </button>
              <button
                type="button"
                onClick={() => setTab("barcode")}
                className={`nb-btn flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-mono font-bold uppercase ${
                  tab === "barcode"
                    ? "bg-[var(--mustard)] text-[#141414]"
                    : "bg-[var(--bg)] text-[var(--ink)]"
                }`}
              >
                <Barcode className="h-4 w-4" />
                Barcode
              </button>
              <button
                type="button"
                onClick={() => setTab("search")}
                className={`nb-btn flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-mono font-bold uppercase ${
                  tab === "search"
                    ? "bg-[var(--olive)] text-[#141414]"
                    : "bg-[var(--bg)] text-[var(--ink)]"
                }`}
              >
                <Search className="h-4 w-4" />
                Search
              </button>
            </div>

            {tab === "photo" && (
              <div className="space-y-4">
                <p className="text-sm text-[var(--muted)]">
                  Take or upload a meal photo. It is compressed before upload and{" "}
                  {trackerPrefs.keepScannedPhotos
                    ? "saved locally per your setting."
                    : "deleted immediately after analysis."}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={scanLoading}
                    onClick={startPhotoCamera}
                    className="nb-btn flex items-center justify-center gap-2 bg-[var(--terracotta)] px-4 py-3 text-sm font-bold text-[#141414] disabled:opacity-60"
                  >
                    <Camera className="h-4 w-4" />
                    Take Photo
                  </button>
                  <button
                    type="button"
                    disabled={scanLoading}
                    onClick={() => fileInputRef.current?.click()}
                    className="nb-btn flex items-center justify-center gap-2 bg-[var(--bg)] px-4 py-3 text-sm font-bold text-[var(--ink)] disabled:opacity-60"
                  >
                    <Upload className="h-4 w-4" />
                    Upload Photo
                  </button>
                </div>

                <div className={photoCameraActive ? "space-y-2" : "hidden"}>
                  <video
                    ref={photoVideoRef}
                    playsInline
                    muted
                    autoPlay
                    className="w-full max-h-64 border-[3px] border-[var(--border)] bg-black object-cover"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={capturePhotoFromCamera}
                      className="nb-btn flex items-center gap-1.5 bg-[var(--terracotta)] px-4 py-2 text-xs font-bold text-[#141414]"
                    >
                      <Camera className="h-4 w-4" />
                      Capture Photo
                    </button>
                    <button
                      type="button"
                      onClick={stopPhotoCamera}
                      className="nb-btn bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>

                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => handlePhotoSelected(e.target.files?.[0])}
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handlePhotoSelected(e.target.files?.[0])}
                />

                {scanLoading && (
                  <div className="flex items-center gap-2 border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 text-sm">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analysing photo and matching nutrition databases...
                  </div>
                )}

                {scanError && (
                  <div className="space-y-2 border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 text-sm">
                    <p className="font-medium text-[var(--ink)]">{scanError}</p>
                    <button
                      type="button"
                      onClick={() => setTab("search")}
                      className="nb-btn bg-[var(--mustard)] px-3 py-1.5 text-xs font-bold text-[#141414]"
                    >
                      Switch to Search / Manual Entry
                    </button>
                  </div>
                )}
              </div>
            )}

            {tab === "barcode" && (
              <div className="space-y-4">
                <p className="text-sm text-[var(--muted)]">
                  Scan a packaged food barcode or enter the digits manually to look up Open Food Facts nutrition data.
                </p>

                {cameraSupported && (
                  <div className="space-y-2">
                    {!cameraActive && (
                      <button
                        type="button"
                        onClick={startBarcodeCamera}
                        className="nb-btn flex items-center gap-2 bg-[var(--mustard)] px-4 py-2.5 text-sm font-bold text-[#141414]"
                      >
                        <Camera className="h-4 w-4" />
                        Open Barcode Camera
                      </button>
                    )}
                    <div className={cameraActive ? "space-y-2" : "hidden"}>
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        autoPlay
                        className="w-full max-h-56 border-[3px] border-[var(--border)] bg-black object-cover"
                      />
                      <button
                        type="button"
                        onClick={stopBarcodeCamera}
                        className="nb-btn bg-[var(--bg)] px-3 py-1.5 text-xs font-bold text-[var(--ink)]"
                      >
                        Stop Camera
                      </button>
                    </div>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    lookupBarcode(barcodeInput);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    inputMode="numeric"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    placeholder="Enter barcode digits (e.g. 8901058851229)"
                    aria-label="Barcode number"
                    className="nb-input flex-1 px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={barcodeLoading}
                    className="nb-btn bg-[var(--terracotta)] px-4 py-2 text-sm font-bold text-[#141414] disabled:opacity-60"
                  >
                    {barcodeLoading ? "Looking up..." : "Lookup"}
                  </button>
                </form>

                {barcodeError && (
                  <div className="space-y-2 border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 text-sm">
                    <p>{barcodeError}</p>
                    <button
                      type="button"
                      onClick={() => setTab("search")}
                      className="nb-btn bg-[var(--olive)] px-3 py-1.5 text-xs font-bold text-[#141414]"
                    >
                      Search or Enter Manually
                    </button>
                  </div>
                )}
              </div>
            )}

            {tab === "search" && (
              <div className="space-y-3">
                <form onSubmit={handleSearchSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search dal, chawal, dahi, aloo, paneer, dosa..."
                    aria-label="Search foods"
                    className="nb-input flex-1 px-3 py-2 text-sm min-w-0"
                  />
                  <button
                    type="submit"
                    disabled={searchLoading}
                    className="nb-btn bg-[var(--olive)] px-3 sm:px-4 py-2 text-sm font-bold text-[#141414] shrink-0"
                  >
                    {searchLoading ? "..." : "Search"}
                  </button>
                </form>

                {/* Diet, Jain & Allergen Filters */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Filter by diet type"
                      value={dietFilter}
                      onChange={(e) => setDietFilter(e.target.value as DietType | "all")}
                      className="nb-input px-2 py-1 text-xs font-medium"
                    >
                      <option value="all">All diets</option>
                      <option value="vegetarian">Vegetarian</option>
                      <option value="eggetarian">Eggetarian</option>
                      <option value="vegan">Vegan</option>
                      <option value="non_vegetarian">Non-veg</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setJainOnly((v) => !v)}
                      className={`nb-btn px-2.5 py-1 text-xs font-bold ${
                        jainOnly
                          ? "bg-[var(--olive)] text-[#141414]"
                          : "bg-[var(--bg)] text-[var(--ink)]"
                      }`}
                    >
                      {jainOnly ? "✓ Jain-friendly" : "Jain-friendly"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAllergenFilters((v) => !v)}
                      className="nb-btn flex items-center gap-1 bg-[var(--bg)] px-2.5 py-1 text-xs font-bold text-[var(--ink)]"
                    >
                      <Filter className="h-3 w-3" />
                      Allergens{excludeAllergens.length > 0 ? ` (${excludeAllergens.length})` : ""}
                    </button>
                    <span className="text-[11px] text-[var(--muted)] ml-auto">
                      {combinedCatalog.length} foods indexed
                    </span>
                  </div>

                  {showAllergenFilters && (
                    <div className="flex flex-wrap gap-1.5 border-[2px] border-[var(--border)] bg-[var(--bg)] p-2">
                      <span className="text-[11px] font-mono uppercase text-[var(--muted)] w-full">
                        Exclude allergens:
                      </span>
                      {ALLERGEN_FILTER_OPTIONS.map((alg) => {
                        const active = excludeAllergens.includes(alg);
                        return (
                          <button
                            key={alg}
                            type="button"
                            onClick={() =>
                              setExcludeAllergens((prev) =>
                                active ? prev.filter((a) => a !== alg) : [...prev, alg]
                              )
                            }
                            className={`nb-btn px-2 py-0.5 text-[11px] font-semibold capitalize ${
                              active
                                ? "bg-[var(--terracotta)] text-[#141414]"
                                : "bg-[var(--surface)] text-[var(--ink)]"
                            }`}
                          >
                            {active ? `✕ ${alg}` : alg}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Meal Combos */}
                <div>
                  <p className="text-xs font-mono font-bold uppercase text-[var(--muted)] mb-1.5 flex items-center gap-1">
                    <Utensils className="h-3 w-3" /> Quick Meal Combos
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[...mealCombos, ...DEFAULT_MEAL_COMBOS].slice(0, 5).map((combo) => (
                      <button
                        key={combo.id}
                        type="button"
                        onClick={() => handleApplyCombo(combo)}
                        title={combo.description}
                        className="nb-btn bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)]"
                      >
                        + {combo.name}
                      </button>
                    ))}
                  </div>
                </div>

                {favoriteFoods.length > 0 && (
                  <div>
                    <p className="text-xs font-mono font-bold uppercase text-[var(--muted)] mb-1.5">
                      Favourites
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {favoriteFoods.slice(0, 6).map((fav) => (
                        <button
                          key={fav.id}
                          type="button"
                          onClick={() => addMatchToReview(fav, "search")}
                          className="nb-btn flex items-center gap-1 bg-[var(--mustard)]/30 px-2.5 py-1 text-xs font-semibold text-[var(--ink)]"
                        >
                          <Star className="h-3 w-3 fill-current" />
                          {fav.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {recentFoods.length > 0 && (
                  <div>
                    <p className="text-xs font-mono font-bold uppercase text-[var(--muted)] mb-1.5">
                      Recent
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {recentFoods.slice(0, 6).map((rec) => (
                        <button
                          key={rec.id}
                          type="button"
                          onClick={() => addMatchToReview(rec, "search")}
                          className="nb-btn bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)]"
                        >
                          + {rec.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {searchResults.length === 0 ? (
                    <p className="text-xs text-[var(--muted)] py-3 text-center">
                      No matching foods found for current filters. Try clearing filters or adding a custom food below.
                    </p>
                  ) : (
                    searchResults.map((food) => {
                      const fav = isFavorite(food.id);
                      const { dietConflicts, allergyConflicts } = getProfileConflicts(food, profile);
                      const conflicts = [...allergyConflicts.map((a) => `Contains ${a}`), ...dietConflicts];
                      const basis = food.unitBasis || "100g";
                      return (
                        <div
                          key={food.id}
                          className="flex items-center justify-between gap-2 border-[2px] border-[var(--border)] bg-[var(--bg)] p-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold truncate flex items-center gap-1.5">
                              <span className="truncate">{food.name}</span>
                              {food.checkValues && (
                                <span
                                  title={food.warnings?.join("; ") || "Values flagged during import validation — please verify"}
                                  className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wide text-[#F59E0B]"
                                >
                                  <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
                                  check values
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-[var(--muted)]">
                              {food.source}
                              {food.confidence ? ` · ${food.confidence}` : ""}
                              {food.householdUnit ? ` · ${food.householdUnit}` : ""}
                              {!trackerPrefs.hideCalories &&
                                (food.per100g.calories !== null
                                  ? ` · ${food.per100g.calories} kcal/${basis}`
                                  : ` · Cal: not available`)}
                              {food.per100g.proteinG !== null &&
                                ` · ${food.per100g.proteinG}g P`}
                            </p>
                            {conflicts.length > 0 && (
                              <p className="text-[11px] font-semibold text-[var(--terracotta)] flex items-center gap-1 mt-0.5">
                                <AlertTriangle className="h-3 w-3 shrink-0" />
                                {conflicts.join(" · ")}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleFavorite(food)}
                              aria-label={
                                fav ? `Remove ${food.name} from favourites` : `Add ${food.name} to favourites`
                              }
                              className="nb-btn bg-[var(--surface)] p-1.5 text-[var(--ink)]"
                            >
                              <Star
                                className={`h-3.5 w-3.5 ${
                                  fav ? "fill-[var(--mustard)] text-[var(--mustard)]" : ""
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => addMatchToReview(food, "search")}
                              className="nb-btn bg-[var(--terracotta)] px-2.5 py-1 text-xs font-bold text-[#141414]"
                            >
                              Select
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="border-t-[2px] border-[var(--border)] pt-3">
                  <button
                    type="button"
                    onClick={() => setShowManualForm((v) => !v)}
                    className="nb-btn bg-[var(--bg)] px-3 py-1.5 text-xs font-bold text-[var(--ink)]"
                  >
                    {showManualForm ? "Hide Manual Entry" : "+ Enter Custom Food Manually"}
                  </button>

                  {showManualForm && (
                    <form
                      onSubmit={handleAddManualFood}
                      className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2 border-[2px] border-[var(--border)] bg-[var(--bg)] p-3"
                    >
                      <input
                        type="text"
                        required
                        value={manualName}
                        onChange={(e) => setManualName(e.target.value)}
                        placeholder="Food name"
                        className="nb-input col-span-2 sm:col-span-3 px-2.5 py-1.5 text-sm"
                      />
                      <label className="text-xs">
                        Serving (g)
                        <input
                          type="number"
                          min={1}
                          value={manualGrams}
                          onChange={(e) => setManualGrams(e.target.value)}
                          className="nb-input mt-0.5 w-full px-2 py-1 text-sm"
                        />
                      </label>
                      {!trackerPrefs.hideCalories && (
                        <label className="text-xs">
                          Calories (kcal)
                          <input
                            type="number"
                            min={0}
                            value={manualCalories}
                            onChange={(e) => setManualCalories(e.target.value)}
                            placeholder="Optional"
                            className="nb-input mt-0.5 w-full px-2 py-1 text-sm"
                          />
                        </label>
                      )}
                      <label className="text-xs">
                        Protein (g)
                        <input
                          type="number"
                          min={0}
                          step="0.1"
                          value={manualProtein}
                          onChange={(e) => setManualProtein(e.target.value)}
                          placeholder="Optional"
                          className="nb-input mt-0.5 w-full px-2 py-1 text-sm"
                        />
                      </label>
                      <label className="text-xs">
                        Carbs (g)
                        <input
                          type="number"
                          min={0}
                          step="0.1"
                          value={manualCarbs}
                          onChange={(e) => setManualCarbs(e.target.value)}
                          placeholder="Optional"
                          className="nb-input mt-0.5 w-full px-2 py-1 text-sm"
                        />
                      </label>
                      <label className="text-xs">
                        Fat (g)
                        <input
                          type="number"
                          min={0}
                          step="0.1"
                          value={manualFat}
                          onChange={(e) => setManualFat(e.target.value)}
                          placeholder="Optional"
                          className="nb-input mt-0.5 w-full px-2 py-1 text-sm"
                        />
                      </label>
                      <label className="text-xs">
                        Fibre (g)
                        <input
                          type="number"
                          min={0}
                          step="0.1"
                          value={manualFibre}
                          onChange={(e) => setManualFibre(e.target.value)}
                          placeholder="Optional"
                          className="nb-input mt-0.5 w-full px-2 py-1 text-sm"
                        />
                      </label>
                      <label className="col-span-2 sm:col-span-3 flex items-center gap-2 text-xs font-medium pt-1">
                        <input
                          type="checkbox"
                          checked={suggestForDatabase}
                          onChange={(e) => setSuggestForDatabase(e.target.checked)}
                          className="accent-[var(--terracotta)]"
                        />
                        Suggest this food/recipe for the shared database
                      </label>
                      <button
                        type="submit"
                        className="nb-btn col-span-2 sm:col-span-3 bg-[var(--olive)] py-2 text-xs font-bold text-[#141414]"
                      >
                        Save Custom Food &amp; Review
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {step === "review" && (
          <div className="space-y-4">
            {inputMethod === "photo" && (
              <div className="flex items-start gap-2 border-[2px] border-[var(--border)] bg-[var(--mustard)]/25 p-3 text-xs">
                <Sparkles className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Photo portion estimates are approximate. Adjust grams or swap any matched item below before saving.
                </span>
              </div>
            )}

            {/* Meal selector */}
            <div>
              <p className="text-xs font-mono font-bold uppercase text-[var(--muted)] mb-1.5">
                Meal Slot
              </p>
              <div className="grid grid-cols-4 gap-2">
                {MEAL_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMeal(opt.value)}
                    className={`nb-btn py-1.5 text-xs font-bold ${
                      meal === opt.value
                        ? "bg-[var(--terracotta)] text-[#141414]"
                        : "bg-[var(--bg)] text-[var(--ink)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {reviewItems.length === 0 ? (
              <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-4 text-sm text-center">
                No items left in this meal. Add an item below to save.
              </div>
            ) : (
              <div className="space-y-3">
                {reviewItems.map((item) => {
                  const hasConflict =
                    item.dietConflicts.length > 0 ||
                    item.allergyConflicts.length > 0;
                  return (
                    <div
                      key={item.id}
                      className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold">{item.matchedFood.name}</p>
                          <p className="text-xs text-[var(--muted)]">
                            Source: {item.matchedFood.source}
                            {item.matchedFood.confidence && ` · ${item.matchedFood.confidence}`}
                            {item.confidence !== undefined &&
                              ` · Detection confidence: ${Math.round(
                                item.confidence * 100
                              )}%`}
                            {item.isEstimated && " · Estimated portion"}
                          </p>
                          {(item.matchedFood.isDish || item.matchedFood.isIndianDish) && (
                            <p className="text-[11px] text-[var(--muted)] italic mt-0.5">
                              Typical value; varies by recipe and restaurant.
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(item.matchedFood.confidence === "computed from recipe" ||
                            item.matchedFood.recipe) && (
                            <button
                              type="button"
                              onClick={() => void handleToggleRecipe(item.matchedFood)}
                              className="nb-btn flex items-center gap-1 bg-[var(--surface)] px-2 py-1 text-xs font-bold text-[var(--ink)]"
                            >
                              <BookOpen className="h-3 w-3" />
                              Recipe
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (editingCustomItemId === item.id) {
                                setEditingCustomItemId(null);
                              } else {
                                setEditingCustomItemId(item.id);
                                setCustomEditName(`${item.matchedFood.name} (My Recipe)`);
                                setCustomEditCal(item.nutrients.calories !== null ? String(item.nutrients.calories) : "");
                                setCustomEditProtein(item.nutrients.proteinG !== null ? String(item.nutrients.proteinG) : "");
                                setCustomEditCarbs(item.nutrients.carbsG !== null ? String(item.nutrients.carbsG) : "");
                                setCustomEditFat(item.nutrients.fatG !== null ? String(item.nutrients.fatG) : "");
                              }
                            }}
                            className="nb-btn flex items-center gap-1 bg-[var(--surface)] px-2 py-1 text-xs font-bold text-[var(--ink)]"
                          >
                            <Save className="h-3 w-3" />
                            Customise
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSwappingItemId(
                                swappingItemId === item.id ? null : item.id
                              )
                            }
                            className="nb-btn bg-[var(--surface)] px-2 py-1 text-xs font-bold text-[var(--ink)]"
                          >
                            Swap
                          </button>
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            aria-label={`Remove ${item.matchedFood.name}`}
                            className="nb-btn bg-[var(--surface)] p-1.5 text-[var(--ink)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {hasConflict && (
                        <div className="flex items-start gap-2 border-[2px] border-[var(--border)] bg-[var(--terracotta)]/25 p-2 text-xs font-medium">
                          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                          <div>
                            {[...item.allergyConflicts, ...item.dietConflicts].map(
                              (msg, idx) => (
                                <p key={idx}>{msg}</p>
                              )
                            )}
                          </div>
                        </div>
                      )}

                      {/* Household unit quick-switcher + grams slider */}
                      {item.matchedFood.portions && item.matchedFood.portions.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {item.matchedFood.portions.map((p) => (
                            <button
                              key={p.label}
                              type="button"
                              title={p.source}
                              onClick={() => updateItemPortion(item.id, p.grams, p.label)}
                              className={`nb-btn px-2 py-0.5 text-[11px] font-semibold ${
                                item.portionGrams === p.grams
                                  ? "bg-[var(--mustard)] text-[#141414]"
                                  : "bg-[var(--surface)] text-[var(--ink)]"
                              }`}
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Portion slider + numeric input */}
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="flex-1 min-w-[160px] text-xs font-medium">
                          Portion ({item.householdLabel || `${item.portionGrams}${item.matchedFood.unitBasis === "100ml" ? "ml" : "g"}`})
                          <input
                            type="range"
                            min={10}
                            max={600}
                            step={5}
                            value={Math.min(600, item.portionGrams)}
                            onChange={(e) =>
                              updateItemPortion(item.id, Number(e.target.value))
                            }
                            className="mt-1 w-full accent-[var(--terracotta)]"
                          />
                        </label>
                        <label className="text-xs font-medium">
                          {item.matchedFood.unitBasis === "100ml" ? "ml" : "Grams"}
                          <input
                            type="number"
                            min={1}
                            max={2000}
                            value={item.portionGrams}
                            onChange={(e) =>
                              updateItemPortion(item.id, Number(e.target.value))
                            }
                            className="nb-input ml-1.5 w-20 px-2 py-1 text-sm"
                          />
                        </label>
                      </div>

                      {expandedRecipes[item.matchedFood.id] && (
                        <div className="border-[2px] border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs space-y-1">
                          {expandedRecipes[item.matchedFood.id] === "loading" ? (
                            <p className="text-[var(--muted)]">Loading recipe details...</p>
                          ) : expandedRecipes[item.matchedFood.id] === "none" ? (
                            <p className="text-[var(--muted)]">
                              Ingredient breakdown not available for this entry.
                            </p>
                          ) : (
                            <>
                              <p className="font-bold">
                                Standard Recipe (yield:{" "}
                                {(expandedRecipes[item.matchedFood.id] as FoodRecipeInfo).yieldGrams}
                                g)
                              </p>
                              <p className="text-[11px] text-[var(--muted)]">
                                {(expandedRecipes[item.matchedFood.id] as FoodRecipeInfo).oilAndWaterNote}
                              </p>
                              <ul className="list-disc pl-4 space-y-0.5 pt-1">
                                {(expandedRecipes[item.matchedFood.id] as FoodRecipeInfo).ingredients.map(
                                  (ing, idx) => (
                                    <li key={idx}>
                                      {ing.name}
                                      {ing.grams > 0 ? ` — ${ing.grams}g` : ""}
                                    </li>
                                  )
                                )}
                              </ul>
                            </>
                          )}
                        </div>
                      )}

                      {editingCustomItemId === item.id && (
                        <div className="border-[2px] border-[var(--border)] bg-[var(--surface)] p-2.5 space-y-2 text-xs">
                          <p className="font-bold">Save Custom Edited Version (for {item.portionGrams}g)</p>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                            <input
                              type="text"
                              value={customEditName}
                              onChange={(e) => setCustomEditName(e.target.value)}
                              placeholder="Custom name"
                              className="nb-input col-span-2 sm:col-span-5 px-2 py-1 text-xs"
                            />
                            <input
                              type="number"
                              value={customEditCal}
                              onChange={(e) => setCustomEditCal(e.target.value)}
                              placeholder="kcal"
                              className="nb-input px-2 py-1 text-xs"
                            />
                            <input
                              type="number"
                              value={customEditProtein}
                              onChange={(e) => setCustomEditProtein(e.target.value)}
                              placeholder="P (g)"
                              className="nb-input px-2 py-1 text-xs"
                            />
                            <input
                              type="number"
                              value={customEditCarbs}
                              onChange={(e) => setCustomEditCarbs(e.target.value)}
                              placeholder="C (g)"
                              className="nb-input px-2 py-1 text-xs"
                            />
                            <input
                              type="number"
                              value={customEditFat}
                              onChange={(e) => setCustomEditFat(e.target.value)}
                              placeholder="F (g)"
                              className="nb-input px-2 py-1 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveCustomVersion(item)}
                              className="nb-btn bg-[var(--olive)] px-2 py-1 font-bold text-[#141414]"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-3 text-xs font-mono">
                        {!trackerPrefs.hideCalories && (
                          <span>
                            Cal:{" "}
                            <strong>
                              {item.nutrients.calories !== null
                                ? `${item.nutrients.calories} kcal`
                                : "not available"}
                            </strong>
                          </span>
                        )}
                        <span>
                          P:{" "}
                          <strong>
                            {item.nutrients.proteinG !== null
                              ? `${item.nutrients.proteinG}g`
                              : "not available"}
                          </strong>
                        </span>
                        <span>
                          C:{" "}
                          <strong>
                            {item.nutrients.carbsG !== null
                              ? `${item.nutrients.carbsG}g`
                              : "not available"}
                          </strong>
                        </span>
                        <span>
                          F:{" "}
                          <strong>
                            {item.nutrients.fatG !== null
                              ? `${item.nutrients.fatG}g`
                              : "not available"}
                          </strong>
                        </span>
                        <span>
                          Fibre:{" "}
                          <strong>
                            {item.nutrients.fibreG !== null
                              ? `${item.nutrients.fibreG}g`
                              : "not available"}
                          </strong>
                        </span>
                      </div>

                      {item.missingNutrients.length > 0 && (
                        <p className="text-[11px] text-[var(--muted)]">
                          {item.missingNutrients.length} nutrient fields not available in this database entry (never counted as 0).
                        </p>
                      )}

                      {swappingItemId === item.id && (
                        <div className="border-t-[2px] border-[var(--border)] pt-2 space-y-2">
                          <form onSubmit={handleSwapSearch} className="flex gap-2">
                            <input
                              type="text"
                              value={swapQuery}
                              onChange={(e) => setSwapQuery(e.target.value)}
                              placeholder="Search replacement match..."
                              className="nb-input flex-1 px-2.5 py-1 text-xs"
                            />
                            <button
                              type="submit"
                              disabled={swapLoading}
                              className="nb-btn bg-[var(--mustard)] px-2.5 py-1 text-xs font-bold text-[#141414]"
                            >
                              {swapLoading ? "..." : "Find"}
                            </button>
                          </form>
                          <div className="space-y-1 max-h-36 overflow-y-auto">
                            {swapResults.map((cand) => (
                              <button
                                key={cand.id}
                                type="button"
                                onClick={() => applySwap(item.id, cand)}
                                className="w-full text-left border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs hover:bg-[var(--mustard)]/25"
                              >
                                <strong>{cand.name}</strong> · {cand.source}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Totals summary */}
            {reviewItems.length > 0 && (
              <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono font-bold uppercase">Meal Review Total</p>
                  <button
                    type="button"
                    onClick={() => setShowSaveCombo((v) => !v)}
                    className="nb-btn bg-[var(--surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink)]"
                  >
                    {showSaveCombo ? "Cancel Combo" : "+ Save as Combo"}
                  </button>
                </div>
                <p className="font-mono">
                  {!trackerPrefs.hideCalories &&
                    `Calories: ${
                      reviewTotals.calories !== null
                        ? `${reviewTotals.calories} kcal`
                        : "not available"
                    } · `}
                  Protein:{" "}
                  {reviewTotals.proteinG !== null ? `${reviewTotals.proteinG}g` : "not available"} · Carbs:{" "}
                  {reviewTotals.carbsG !== null ? `${reviewTotals.carbsG}g` : "not available"} · Fat:{" "}
                  {reviewTotals.fatG !== null ? `${reviewTotals.fatG}g` : "not available"}
                </p>
                {showSaveCombo && (
                  <form onSubmit={handleSaveCurrentAsCombo} className="flex gap-2 pt-1">
                    <input
                      type="text"
                      required
                      value={comboNameInput}
                      onChange={(e) => setComboNameInput(e.target.value)}
                      placeholder="e.g. 2 Rotis + Dal + Sabzi"
                      className="nb-input flex-1 px-2 py-1 text-xs"
                    />
                    <button
                      type="submit"
                      className="nb-btn bg-[var(--olive)] px-3 py-1 text-xs font-bold text-[#141414]"
                    >
                      Save Combo
                    </button>
                  </form>
                )}
                {reviewMissing.length > 0 && (
                  <p className="text-[var(--muted)]">
                    Some micronutrient fields are not available in at least one matched item (never counted as 0).
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setTab("search");
                  setStep("input");
                }}
                className="nb-btn flex items-center gap-1.5 bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--ink)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Missing Item
              </button>

              <button
                type="button"
                disabled={reviewItems.length === 0}
                onClick={handleConfirmSave}
                className="nb-btn flex items-center gap-1.5 bg-[var(--terracotta)] px-4 py-2 text-sm font-bold text-[#141414] disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                Confirm & Save to Daily Log
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
