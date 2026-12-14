import { AlertTriangle, CheckCircle2, FolderOpen, Globe, RotateCcw, Trash2, X } from "lucide-react";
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
            Student Photos
          </h1>
          <button
            type="button"
            onClick={handleClose}
            autoFocus
            aria-label="Close"
            className="folio-pill flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--surface-hover)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="panel-scroll space-y-5 p-5 text-sm">
          {/* Status Banner explaining why remote photos are missing */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
            <div className="flex items-start gap-3">
              {localCount > 0 || remoteStatus === "online" ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              ) : (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              )}
              <div>
                <div className="font-semibold">
                  {localCount > 0
                    ? `Local folder loaded (${localCount} students)`
                    : remoteStatus === "online"
                      ? "Remote photo source is online"
                      : remoteStatus === "checking"
                        ? "Checking remote photo host..."
                        : "Original GitHub photo repo returns 404"}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                  The original <code className="font-mono-tech">utils.py</code> loaded photos from{" "}
                  <code className="font-mono-tech">raw.githubusercontent.com/pythonista69/r20/main/images</code>,
                  which currently returns <strong>404 Not Found</strong> (deleted or made private on GitHub), and no images are stored inside this repository.
                </p>
              </div>
            </div>
          </div>

          {/* Option 1: Pick Local Images Folder */}
          <div className="folio-card rounded-2xl p-4">
            <h2 className="font-medium">Load from a local folder</h2>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              If you have the <code className="font-mono-tech">images/</code> folder on your computer (matching{" "}
              <code className="font-mono-tech">R20XXXX/0.jpg</code> or <code className="font-mono-tech">R20XXXX.jpg</code>), pick it here. Everything stays in your browser.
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
                  setLoadedSummary(`Matched photos for ${n} students!`);
                }
              }}
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => folderInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
              >
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Choose Folder
              </button>
              {localCount > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    clearLocalFiles();
                    setLoadedSummary(null);
                  }}
                  className="folio-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs hover:bg-[var(--surface-hover)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear ({localCount})
                </button>
              ) : null}
            </div>
            {loadedSummary ? (
              <div className="mt-2 font-mono-tech text-xs text-[var(--accent)]">{loadedSummary}</div>
            ) : null}
          </div>

          {/* Option 2: Alternate Mirror Base URL */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setBaseUrl(urlDraft);
            }}
            className="folio-card rounded-2xl p-4"
          >
            <label htmlFor="photo-base-url" className="font-medium">
              Or use an alternate image mirror URL
            </label>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Base path serving <code className="font-mono-tech">/R200001/0.jpg</code> or <code className="font-mono-tech">/R200001.jpg</code>.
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
                className="folio-pill inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold hover:bg-[var(--surface-hover)]"
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                Test
              </button>
            </div>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={recheckRemote}
                className="font-mono-tech text-[11px] text-[var(--ink-muted)] hover:underline"
              >
                Recheck current URL
              </button>
              <span className="text-[var(--border-strong)]">·</span>
              <button
                type="button"
                onClick={() => {
                  resetBaseUrl();
                  setUrlDraft("https://raw.githubusercontent.com/pythonista69/r20/main/images");
                }}
                className="inline-flex items-center gap-1 font-mono-tech text-[11px] text-[var(--ink-muted)] hover:underline"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset default
              </button>
            </div>
          </form>
        </div>
      </div>
    </dialog>
  );
}
