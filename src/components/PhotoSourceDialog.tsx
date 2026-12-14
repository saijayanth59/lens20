import { useCallback, useEffect, useRef, useState } from "react";
import { usePhotoSource } from "../hooks/usePhotoSource";
import { attachLightDismissFallback, closeModalAnimated } from "../utils/dialog";

interface PhotoSourceDialogProps {
  open: boolean;
  onClose: () => void;
}

export function PhotoSourceDialog({ open, onClose }: PhotoSourceDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const {
    baseUrl,
    setBaseUrl,
    resetBaseUrl,
    remoteStatus,
    recheckRemote,
    localCount,
    loadLocalFiles,
    clearLocalFiles,
  } = usePhotoSource();

  const [urlDraft, setUrlDraft] = useState(baseUrl);
  const [loadedSummary, setLoadedSummary] = useState<string | null>(null);

  const handleClose = useCallback(async () => {
    await closeModalAnimated(dialogRef.current);
    onClose();
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setUrlDraft(baseUrl);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      closeModalAnimated(dialog);
    }
  }, [open, baseUrl]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      handleClose();
    };
    dialog.addEventListener("cancel", onCancel);
    const cleanup = attachLightDismissFallback(dialog, handleClose);
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      cleanup();
    };
  }, [handleClose]);

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="photos-dialog-title"
      className="native-modal !max-w-lg overflow-hidden"
    >
      <div className="flex flex-col">
        <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-5 py-4">
          <h1 id="photos-dialog-title" className="font-display text-3xl">
            Photos
          </h1>
          <button
            type="button"
            onClick={handleClose}
            autoFocus
            aria-label="Close"
            className="folio-pill flex h-9 w-9 items-center justify-center rounded-full font-mono-tech text-sm hover:bg-[var(--surface-hover)]"
          >
            ×
          </button>
        </div>

        <div className="panel-scroll space-y-5 p-5 text-sm">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
            <div className="font-semibold">
              {localCount > 0
                ? `Loaded photos for ${localCount} students from your folder`
                : remoteStatus === "online"
                  ? "Photo host is online"
                  : remoteStatus === "checking"
                    ? "Checking photo link..."
                    : "The old GitHub photo link is down (404)"}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
              The original app fetched portraits from{" "}
              <code className="font-mono-tech">raw.githubusercontent.com/pythonista69/r20/main/images</code>,
              which no longer exists publicly, and no image files are saved inside this repo.
            </p>
          </div>

          <div className="folio-card rounded-2xl p-4">
            <h2 className="font-medium">Pick a local folder</h2>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              If you have the <code className="font-mono-tech">images/</code> folder (<code className="font-mono-tech">R20XXXX/0.jpg</code> or{" "}
              <code className="font-mono-tech">R20XXXX.jpg</code>), pick it here. Nothing gets uploaded.
            </p>
            <input
              ref={folderInputRef}
              type="file"
              multiple
              webkitdirectory=""
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  const n = loadLocalFiles(e.target.files);
                  setLoadedSummary(`Matched photos for ${n} students.`);
                }
              }}
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => folderInputRef.current?.click()}
                className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
              >
                Choose Folder
              </button>
              {localCount > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    clearLocalFiles();
                    setLoadedSummary(null);
                  }}
                  className="folio-pill rounded-full px-3.5 py-2 text-xs hover:bg-[var(--surface-hover)]"
                >
                  Clear ({localCount})
                </button>
              ) : null}
            </div>
            {loadedSummary ? (
              <div className="mt-2 font-mono-tech text-xs text-[var(--accent)]">{loadedSummary}</div>
            ) : null}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setBaseUrl(urlDraft);
            }}
            className="folio-card rounded-2xl p-4"
          >
            <label htmlFor="photo-base-url" className="font-medium">
              Or paste a working photo base URL
            </label>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Supports either <code className="font-mono-tech">/R200001/0.jpg</code> or <code className="font-mono-tech">/R200001.jpg</code>.
            </p>
            <div className="mt-3 flex gap-2">
              <input
                id="photo-base-url"
                type="url"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 font-mono-tech text-xs"
              />
              <button
                type="submit"
                className="folio-pill rounded-xl px-3.5 py-2 text-xs font-semibold hover:bg-[var(--surface-hover)]"
              >
                Test
              </button>
            </div>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={recheckRemote}
                className="font-mono-tech text-[11px] text-[var(--ink-muted)] hover:underline"
              >
                Check again
              </button>
              <span className="text-[var(--border-strong)]">·</span>
              <button
                type="button"
                onClick={() => {
                  resetBaseUrl();
                  setUrlDraft("");
                }}
                className="font-mono-tech text-[11px] text-[var(--ink-muted)] hover:underline"
              >
                Reset default
              </button>
            </div>
          </form>
        </div>
      </div>
    </dialog>
  );
}
