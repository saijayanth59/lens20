import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { IMAGE_BASE } from "../utils/data";

const URL_STORAGE_KEY = "bros-photo-base-url";

export type RemoteStatus = "checking" | "online" | "missing";

interface PhotoSourceContextValue {
  baseUrl: string;
  setBaseUrl: (url: string) => void;
  resetBaseUrl: () => void;
  remoteStatus: RemoteStatus;
  recheckRemote: () => void;
  localCount: number;
  loadLocalFiles: (files: FileList) => number;
  clearLocalFiles: () => void;
  resolvePhotoUrl: (id: string, serial?: number) => string | null;
  getSerialCount: (id: string) => number;
}

const PhotoSourceContext = createContext<PhotoSourceContextValue | null>(null);

function normalizeBase(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function probeUrl(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }
    const img = new Image();
    const timer = setTimeout(() => resolve(false), 3000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(true);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };
    img.src = url;
  });
}

export function PhotoSourceProvider({ children }: { children: ReactNode }) {
  const [baseUrl, setBaseUrlState] = useState<string>(() => {
    try {
      return localStorage.getItem(URL_STORAGE_KEY) || IMAGE_BASE;
    } catch {
      return IMAGE_BASE;
    }
  });
  const [remoteStatus, setRemoteStatus] = useState<RemoteStatus>("checking");
  const [remoteLayout, setRemoteLayout] = useState<"nested" | "flat">("nested");
  const [localMap, setLocalMap] = useState<Map<string, string[]>>(() => new Map());
  const objectUrlsRef = useRef<string[]>([]);

  const checkUrl = useCallback(async (url: string) => {
    setRemoteStatus("checking");
    const clean = normalizeBase(url);
    const okNested = await probeUrl(`${clean}/R200001/0.jpg`);
    if (okNested) {
      setRemoteLayout("nested");
      setRemoteStatus("online");
      return;
    }
    const okFlat = await probeUrl(`${clean}/R200001.jpg`);
    if (okFlat) {
      setRemoteLayout("flat");
      setRemoteStatus("online");
      return;
    }
    setRemoteStatus("missing");
  }, []);

  useEffect(() => {
    checkUrl(baseUrl);
  }, [baseUrl, checkUrl]);

  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const setBaseUrl = useCallback((url: string) => {
    const clean = normalizeBase(url) || IMAGE_BASE;
    setBaseUrlState(clean);
    try {
      localStorage.setItem(URL_STORAGE_KEY, clean);
    } catch {
      // ignore
    }
  }, []);

  const resetBaseUrl = useCallback(() => {
    setBaseUrlState(IMAGE_BASE);
    try {
      localStorage.removeItem(URL_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const clearLocalFiles = useCallback(() => {
    objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    objectUrlsRef.current = [];
    setLocalMap(new Map());
  }, []);

  const loadLocalFiles = useCallback((files: FileList): number => {
    objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    const createdUrls: string[] = [];
    const grouped = new Map<string, { name: string; url: string }[]>();

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (!f.type.startsWith("image/") && !/\.(jpg|jpeg|png|webp|gif)$/i.test(f.name)) {
        continue;
      }
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      const match = rel.toUpperCase().match(/(R20\d{4})/);
      if (!match) continue;
      const id = match[1];
      const url = URL.createObjectURL(f);
      createdUrls.push(url);
      const list = grouped.get(id) ?? [];
      list.push({ name: f.name, url });
      grouped.set(id, list);
    }

    const sortedMap = new Map<string, string[]>();
    for (const [id, entries] of grouped.entries()) {
      entries.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      sortedMap.set(id, entries.map((e) => e.url));
    }

    objectUrlsRef.current = createdUrls;
    setLocalMap(sortedMap);
    return sortedMap.size;
  }, []);

  const resolvePhotoUrl = useCallback(
    (id: string, serial = 0): string | null => {
      const localList = localMap.get(id.toUpperCase());
      if (localList && localList.length > 0) {
        return localList[((serial % localList.length) + localList.length) % localList.length];
      }
      if (remoteStatus === "online") {
        return remoteLayout === "flat"
          ? `${normalizeBase(baseUrl)}/${id}.jpg`
          : `${normalizeBase(baseUrl)}/${id}/${serial}.jpg`;
      }
      return null;
    },
    [localMap, remoteStatus, remoteLayout, baseUrl]
  );

  const getSerialCount = useCallback(
    (id: string) => localMap.get(id.toUpperCase())?.length ?? 0,
    [localMap]
  );

  return (
    <PhotoSourceContext.Provider
      value={{
        baseUrl,
        setBaseUrl,
        resetBaseUrl,
        remoteStatus,
        recheckRemote: () => checkUrl(baseUrl),
        localCount: localMap.size,
        loadLocalFiles,
        clearLocalFiles,
        resolvePhotoUrl,
        getSerialCount,
      }}
    >
      {children}
    </PhotoSourceContext.Provider>
  );
}

export function usePhotoSource() {
  const ctx = useContext(PhotoSourceContext);
  if (!ctx) throw new Error("usePhotoSource must be used inside PhotoSourceProvider");
  return ctx;
}
