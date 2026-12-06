"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useStoredList } from "@/hooks/useStoredList";
import { ApiError, errorMessage, storeRequest } from "@/lib/store/client";
import type { ProductActivity, PublicContent, Viewer } from "@/lib/store/contracts";
import { storefrontProducts } from "@/lib/store/storefront-products";

type Session = { viewer: Viewer | null; status: "loading" | "ready" | "error"; message?: string };
const emptyActivity: ProductActivity = { favorites: [], recent: [], products: [] };
const isString = (value: unknown): value is string => typeof value === "string";
const favoritesWith = (ids: string[], id: string, favorite: boolean) => favorite ? [...new Set([...ids, id])] : ids.filter((item) => item !== id);

function useStoreState() {
  const [session, setSession] = useState<Session>({ viewer: null, status: "loading" });
  const [content, setContent] = useState<PublicContent | null>(null);
  const [guestFavorites, saveGuestFavorites] = useStoredList("wishlist_items", isString);
  const [guestRecent, saveGuestRecent] = useStoredList("recent_products", isString);
  const [member, setMember] = useState<{ id: string; activity: ProductActivity }>();
  const [activityError, setActivityError] = useState("");
  const activityQueue = useRef<Promise<unknown>>(Promise.resolve());
  const activityRevision = useRef(0);
  const userId = session.viewer?.id;

  const refreshSession = useCallback((signal?: AbortSignal) => {
    return storeRequest<{ viewer: Viewer | null }>("/api/auth/session", "GET", undefined, signal).then(({ viewer }) => {
      if (!signal?.aborted) setSession({ viewer, status: "ready" });
    }, (error: unknown) => {
      if (!signal?.aborted) setSession({ viewer: null, status: "error", message: errorMessage(error) });
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refreshSession(controller.signal);
    const refreshOnFocus = () => void refreshSession(controller.signal);
    window.addEventListener("focus", refreshOnFocus);
    return () => {
      controller.abort();
      window.removeEventListener("focus", refreshOnFocus);
    };
  }, [refreshSession]);

  const refreshContent = useCallback((signal?: AbortSignal) => {
    return storeRequest<PublicContent>("/api/content", "GET", undefined, signal).then((data) => {
      if (!signal?.aborted) setContent(data);
    }, () => {
      // Existing storefront content remains available while the real source is disconnected.
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refreshContent(controller.signal);
    return () => controller.abort();
  }, [refreshContent]);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    const revision = activityRevision.current;
    storeRequest<ProductActivity>("/api/account/activity", "GET", undefined, controller.signal).then((activity) => {
      if (controller.signal.aborted || revision !== activityRevision.current) return;
      setMember({ id: userId, activity });
      setActivityError("");
    }, (error: unknown) => {
      if (!controller.signal.aborted && revision === activityRevision.current) setActivityError(errorMessage(error));
    });
    return () => controller.abort();
  }, [userId]);

  const changeActivity = useCallback((resource: "favorites" | "recent", body: object) => {
    if (!userId) return;
    activityRevision.current++;
    const apply = async () => {
      try {
        const activity = await storeRequest<ProductActivity>(`/api/account/${resource}`, "PUT", body);
        setMember({ id: userId, activity });
        setActivityError("");
      } catch (error) {
        setActivityError(errorMessage(error));
        if (error instanceof ApiError && error.status === 401) await refreshSession();
      }
    };
    activityQueue.current = activityQueue.current.then(apply);
  }, [userId, refreshSession]);

  const memberActivity = member?.id === userId ? member?.activity ?? emptyActivity : emptyActivity;
  const usesGuestStorage = session.status === "ready" && !session.viewer;

  function toggleFavorite(productId: string) {
    if (usesGuestStorage) {
      saveGuestFavorites((ids) => favoritesWith(ids, productId, !ids.includes(productId)));
    } else if (userId) {
      changeActivity("favorites", { productId, favorite: !memberActivity.favorites.includes(productId) });
    }
  }

  const recordView = useCallback((productId: string) => {
    if (usesGuestStorage) {
      saveGuestRecent((ids) => [productId, ...ids.filter((id) => id !== productId)].slice(0, 20));
    } else if (userId) {
      changeActivity("recent", { productId });
    }
  }, [usesGuestStorage, saveGuestRecent, userId, changeActivity]);

  async function logout() {
    await storeRequest("/api/auth/logout", "POST");
    setMember(undefined);
    setActivityError("");
    setSession({ viewer: null, status: "ready" });
  }

  return {
    session, content, refreshSession, refreshContent, logout, recordView, toggleFavorite,
    favorites: usesGuestStorage ? guestFavorites : memberActivity.favorites,
    recent: usesGuestStorage ? guestRecent : memberActivity.recent,
    products: usesGuestStorage ? storefrontProducts : memberActivity.products,
    activityError: userId ? activityError : session.message || "",
  };
}

const StoreContext = createContext<ReturnType<typeof useStoreState> | undefined>(undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  return <StoreContext.Provider value={useStoreState()}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore requires StoreProvider");
  return store;
}
